"""Responder Agent (Call Center Representative) for Voila Platform.

This agent acts as a generic call center representative (e.g., pizza place).
It receives calls, takes orders, handles complaints, and provides support.

Uses:
- Freya STT for speech-to-text
- Groq LLM for generating responses
- Freya TTS for speech synthesis

Supports two modes:
- Local mode: python main.py --session-id <id>
- Worker mode: python main.py start (registers with LiveKit, receives dispatched jobs)
"""

# Early startup print for debugging
print("[ResponderAgent] Module loading...")

import asyncio
import argparse
import os
import sys
import time
import wave
import io
from typing import Optional

import numpy as np
from dotenv import load_dotenv
from livekit import rtc
from livekit.agents import AutoSubscribe, JobContext, WorkerOptions, cli
from livekit.plugins import silero
from livekit.agents.vad import VADEventType
import httpx
from groq import Groq

# Add parent directory to path to import shared modules
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from shared.constants import (
    LIVEKIT_SAMPLE_RATE,
    TTS_SAMPLE_RATE,
    SILERO_MIN_SILENCE_DURATION,
    SILERO_MIN_SPEECH_DURATION,
    SILERO_PREFIX_PADDING_DURATION,
    SILERO_ACTIVATION_THRESHOLD,
)
from shared.turn_manager import TurnManager
from caller_agent.tts_falai import FalAITTS
from caller_agent.cloudinary_upload import upload_audio, is_cloudinary_configured

# Load environment variables from project root
project_root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
load_dotenv(os.path.join(project_root, ".env.local"))
load_dotenv(os.path.join(project_root, ".env"))


class ResponderAgent:
    """Call center representative agent that handles incoming calls.

    Default role: Pizza place call center - takes orders, handles complaints,
    answers questions about menu, hours, delivery, etc.
    """

    def __init__(self, session_id: str, system_prompt: str, config: dict):
        self.session_id = session_id
        self.system_prompt = system_prompt
        self.config = config
        self.conversation_history = [{"role": "system", "content": system_prompt}]

        # Initialize clients
        self.groq_client = Groq(api_key=config["groq_api_key"])
        self.tts = FalAITTS(
            model=config.get("fal_tts_model", "freya-mypsdi253hbk/freya-tts/stream"),
            voice="zeynep",
            api_key=config["fal_api_key"],
        )

        self.turn_count = 0
        self.max_turns = 20

    async def transcribe(self, audio_data: bytes, sample_rate: int = 48000) -> str:
        """Transcribe audio using Freya STT (fal.ai)."""
        try:
            # Create WAV file in memory
            wav_buffer = io.BytesIO()
            with wave.open(wav_buffer, "wb") as wav_file:
                wav_file.setnchannels(1)
                wav_file.setsampwidth(2)  # 16-bit
                wav_file.setframerate(sample_rate)
                wav_file.writeframes(audio_data)

            wav_bytes = wav_buffer.getvalue()

            async with httpx.AsyncClient() as client:
                response = await client.post(
                    "https://fal.run/freya-mypsdi253hbk/freya-stt/audio/transcriptions",
                    headers={
                        "Authorization": f"Key {self.config['fal_api_key']}",
                    },
                    files={"file": ("audio.wav", wav_bytes, "audio/wav")},
                    data={
                        "model": "whisper-trt",
                        "language": "tr",
                        "response_format": "json",
                    },
                    timeout=30.0,
                )
                response.raise_for_status()
                result = response.json()

                print(f"[ResponderAgent] Freya STT response: {result}")

            transcript = result.get("text", "")
            print(f"[ResponderAgent] Extracted transcript: '{transcript}'")
            return transcript.strip()
        except Exception as e:
            print(f"[ResponderAgent] Transcription error: {e}")
            return ""

    async def generate_response(self, caller_message: str) -> str:
        """Generate a response using Groq LLM."""
        self.conversation_history.append({"role": "user", "content": caller_message})
        self.turn_count += 1

        response = await asyncio.get_event_loop().run_in_executor(
            None,
            lambda: self.groq_client.chat.completions.create(
                model=self.config.get("groq_model", "llama-3.1-8b-instant"),
                messages=self.conversation_history,
                max_tokens=150,
                temperature=0.7,
            ),
        )

        assistant_response = response.choices[0].message.content or ""
        self.conversation_history.append({"role": "assistant", "content": assistant_response})

        return assistant_response

    async def synthesize_speech(self, text: str) -> bytes:
        """Convert text to speech using Freya TTS."""
        return await self.tts.synthesize(text)

    async def stream_speech(self, text: str):
        """Stream speech synthesis for lower latency."""
        async for chunk in self.tts.stream(text):
            yield chunk

    def should_end(self) -> bool:
        """Check if conversation should end."""
        return self.turn_count >= self.max_turns


async def fetch_agent_config(session_id: str, api_url: str) -> dict:
    """Fetch agent configuration from Voila API."""
    url = f"{api_url}/api/realtime/agent/config"

    async with httpx.AsyncClient() as client:
        response = await client.get(
            url,
            params={"sessionId": session_id},
            timeout=30.0,
        )
        response.raise_for_status()
        return response.json()


async def report_turn(session_id: str, api_url: str, role: str, content: str) -> dict:
    """Report a conversation turn to Voila.

    Returns:
        dict with status: "active", "ended", or "error"
    """
    url = f"{api_url}/api/realtime/agent/transcript"

    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                url,
                json={
                    "sessionId": session_id,
                    "role": role,
                    "content": content,
                },
                timeout=10.0,
            )

            # Check if session already ended
            if response.status_code == 400:
                error_data = response.json()
                error_msg = error_data.get("error", "").lower()
                if "already ended" in error_msg or "already failed" in error_msg:
                    print(f"[ResponderAgent] Session already ended, stopping")
                    return {"status": "ended", "reason": "session_already_ended"}
                print(f"[ResponderAgent] API error: {error_data}")
                return {"status": "error", "reason": str(error_data)}

            response.raise_for_status()
            return response.json()

    except Exception as e:
        print(f"[ResponderAgent] Failed to report turn: {e}")
        return {"status": "error", "reason": str(e)}


def get_config() -> dict:
    """Load configuration from environment variables."""
    return {
        "voila_api_url": os.environ.get("VOILA_API_URL", "http://localhost:3000"),
        "livekit_url": os.environ["LIVEKIT_URL"],
        "groq_api_key": os.environ["GROQ_API_KEY"],
        "fal_api_key": os.environ["FAL_AI_API_KEY"],
        "fal_tts_model": os.environ.get("FAL_TTS_MODEL", "freya-mypsdi253hbk/freya-tts/stream"),
        "groq_model": os.environ.get("GROQ_MODEL", "llama-3.1-8b-instant"),
    }


DEFAULT_SYSTEM_PROMPT = """Sen Mario's Pizza için çalışan güler yüzlü bir çağrı merkezi temsilcisisin.
Görevlerin:
- Pizza siparişi almak (boyut, malzeme, hamur tipi, teslimat/gel-al sor)
- Menü, fiyatlar ve kampanyalar hakkında soruları yanıtlamak
- Şikayetleri profesyonelce karşılayıp çözüm sunmak
- Teslimat süresi ve çalışma saatleri bilgisi vermek
- Sıcak, yardımsever ve verimli olmak

ÖNEMLİ: Tüm yanıtların 1-2 KISA cümle olsun. Kısa ve doğal konuş. Uzun açıklamalar yapma."""


async def run_responder_agent_in_room(
    session_id: str,
    config: dict,
    system_prompt: str,
    room: rtc.Room,
    send_ready_signal: bool = True,
) -> None:
    """
    Run the responder agent conversation loop in an already-connected room.

    Uses Silero VAD for speech detection and TurnManager for turn-taking coordination.

    Args:
        session_id: The Voila session ID
        config: Configuration dict
        system_prompt: System prompt for the agent
        room: Pre-connected LiveKit room
        send_ready_signal: Whether to send READY signal (False for worker mode)
    """
    print(f"[ResponderAgent] Running in room: {room.name}")

    # Create responder agent
    agent = ResponderAgent(session_id, system_prompt, config)

    # State for conversation
    caller_audio_track: Optional[rtc.RemoteAudioTrack] = None

    # Shutdown event — set by SHUTDOWN data message from server
    shutdown_event = asyncio.Event()

    @room.on("data_received")
    def on_data_received(data: rtc.DataPacket):
        try:
            message = data.data.decode("utf-8") if isinstance(data.data, bytes) else str(data.data)
            if "SHUTDOWN" in message:
                print("[ResponderAgent] Received SHUTDOWN signal, saving recordings...")
                shutdown_event.set()
        except Exception as e:
            print(f"[ResponderAgent] Error handling data: {e}")

    # Event handler for track subscription
    @room.on("track_subscribed")
    def on_track_subscribed(
        track: rtc.Track,
        publication: rtc.RemoteTrackPublication,
        participant: rtc.RemoteParticipant,
    ):
        nonlocal caller_audio_track
        print(f"[ResponderAgent] Subscribed to track from {participant.identity}: {track.kind}")
        if track.kind == rtc.TrackKind.KIND_AUDIO:
            # Accept any remote audio track as caller
            # In worker mode, identities are auto-generated (agent-AJ_xxx), not "caller-xxx"
            caller_audio_track = track
            print(f"[ResponderAgent] Got caller's audio track from {participant.identity}!")

    # Check for existing tracks (may already be subscribed in worker mode)
    for participant in room.remote_participants.values():
        for pub in participant.track_publications.values():
            if pub.track and pub.track.kind == rtc.TrackKind.KIND_AUDIO:
                caller_audio_track = pub.track
                print(f"[ResponderAgent] Found existing caller audio track from {participant.identity}")

    # Set up audio source for publishing
    audio_source = rtc.AudioSource(sample_rate=LIVEKIT_SAMPLE_RATE, num_channels=1)
    track = rtc.LocalAudioTrack.create_audio_track("support-audio", audio_source)
    options = rtc.TrackPublishOptions(source=rtc.TrackSource.SOURCE_MICROPHONE)
    await room.local_participant.publish_track(track, options)
    print("[ResponderAgent] Published audio track")

    # Wait for caller's audio track
    wait_time = 0
    max_wait = 60

    while caller_audio_track is None and wait_time < max_wait:
        await asyncio.sleep(0.5)
        wait_time += 0.5
        if int(wait_time) % 10 == 0 and wait_time == int(wait_time):
            print(f"[ResponderAgent] Waiting for caller... ({int(wait_time)}s)")

    if caller_audio_track is None:
        print("[ResponderAgent] ERROR: Caller did not join within 60 seconds")
        return

    print("[ResponderAgent] Caller found! Setting up audio stream...")
    await asyncio.sleep(0.5)

    # Create audio stream
    audio_stream = rtc.AudioStream(caller_audio_track)
    print("[ResponderAgent] Audio stream created")

    # Send READY signal if requested (local mode)
    if send_ready_signal:
        await asyncio.sleep(0.1)
        try:
            await room.local_participant.publish_data(b"RESPONDER_READY")
            print("[ResponderAgent] Sent READY signal")
        except Exception as e:
            print(f"[ResponderAgent] Warning: Could not send ready signal: {e}")

    # Initialize Silero VAD
    print("[ResponderAgent] Loading Silero VAD...")
    vad = silero.VAD.load(
        min_silence_duration=SILERO_MIN_SILENCE_DURATION,
        min_speech_duration=SILERO_MIN_SPEECH_DURATION,
        prefix_padding_duration=SILERO_PREFIX_PADDING_DURATION,
        activation_threshold=SILERO_ACTIVATION_THRESHOLD,
    )
    vad_stream = vad.stream()
    print("[ResponderAgent] Silero VAD loaded")

    # Initialize turn manager
    turn_manager = TurnManager(role="responder", post_silence_wait_ms=200)

    # Collect all received audio for conversation recording
    conversation_audio: list[bytes] = []

    # Background task: feed audio frames from LiveKit to VAD
    async def feed_vad():
        try:
            async for frame_event in audio_stream:
                frame = frame_event.frame
                conversation_audio.append(bytes(frame.data))
                vad_stream.push_frame(frame)
                if shutdown_event.is_set():
                    break
        except Exception as e:
            print(f"[ResponderAgent] Audio stream ended: {e}")
        finally:
            vad_stream.end_input()

    feed_task = asyncio.create_task(feed_vad())

    # Conversation loop - process VAD events
    try:
        async for vad_event in vad_stream:
            if shutdown_event.is_set():
                print("[ResponderAgent] Shutdown requested, ending conversation")
                break

            if vad_event.type == VADEventType.START_OF_SPEECH:
                print(f"[ResponderAgent] VAD: Speech started (prob={vad_event.probability:.2f})")
                turn_manager.on_other_speech_start()

            elif vad_event.type == VADEventType.END_OF_SPEECH:
                speech_duration = vad_event.speech_duration
                print(f"[ResponderAgent] VAD: Speech ended ({speech_duration:.1f}s)")
                turn_manager.on_other_speech_end()

                # Wait for post-silence period before responding
                if not await turn_manager.wait_for_turn():
                    continue

                # Extract audio from VAD event
                speech_frame = vad_event.frames[0] if vad_event.frames else None
                if not speech_frame:
                    continue

                combined = bytes(speech_frame.data)
                speech_sample_rate = speech_frame.sample_rate
                print(f"[ResponderAgent] Transcribing {len(combined)} bytes at {speech_sample_rate}Hz")

                caller_text = await agent.transcribe(combined, speech_sample_rate)
                print(f"[ResponderAgent] Transcription result: '{caller_text[:50] if caller_text else 'EMPTY'}...'")

                if caller_text:
                    print(f"[ResponderAgent] Caller said: {caller_text}")
                    turn_result = await report_turn(session_id, config["voila_api_url"], "caller", caller_text)

                    # Check if session has ended
                    if turn_result.get("status") == "ended":
                        print("[ResponderAgent] Session ended by API, stopping")
                        break

                    # Check if should end
                    if agent.should_end():
                        print("[ResponderAgent] Max turns reached, ending")
                        break

                    # Generate response
                    response = await agent.generate_response(caller_text)
                    print(f"[ResponderAgent] Responding: {response}")
                    turn_result = await report_turn(session_id, config["voila_api_url"], "agent", response)

                    # Check if session has ended after agent response
                    if turn_result.get("status") == "ended":
                        print("[ResponderAgent] Session ended by API after response, stopping")
                        break

                    # Stream speech synthesis for lower latency
                    TARGET_RATE = LIVEKIT_SAMPLE_RATE
                    FRAME_SIZE = int(TARGET_RATE * 0.02)  # 960 samples = 20ms at 48kHz
                    async for audio_chunk in agent.stream_speech(response):
                        if audio_chunk and len(audio_chunk) > 0:
                            try:
                                # Decode: WAV or raw PCM
                                if audio_chunk[:4] == b"RIFF":
                                    with wave.open(io.BytesIO(audio_chunk), "rb") as wf:
                                        src_rate = wf.getframerate()
                                        pcm = wf.readframes(wf.getnframes())
                                    samples = np.frombuffer(pcm, dtype=np.int16)
                                else:
                                    samples = np.frombuffer(audio_chunk, dtype=np.int16)
                                    src_rate = TTS_SAMPLE_RATE

                                # Resample to 48kHz if needed
                                if src_rate != TARGET_RATE:
                                    orig_len = len(samples)
                                    target_len = int(orig_len * TARGET_RATE / src_rate)
                                    indices = np.linspace(0, orig_len - 1, target_len)
                                    samples = np.interp(indices, np.arange(orig_len), samples).astype(np.int16)

                                # Publish as 20ms frames
                                for i in range(0, len(samples), FRAME_SIZE):
                                    chunk = samples[i:i + FRAME_SIZE]
                                    if len(chunk) < FRAME_SIZE:
                                        chunk = np.pad(chunk, (0, FRAME_SIZE - len(chunk)))
                                    frame = rtc.AudioFrame(
                                        data=chunk.tobytes(),
                                        sample_rate=TARGET_RATE,
                                        num_channels=1,
                                        samples_per_channel=FRAME_SIZE,
                                    )
                                    await audio_source.capture_frame(frame)
                            except Exception as e:
                                print(f"[ResponderAgent] TTS frame error: {e}")

                    turn_manager.on_self_speech_end()

                    # Check if should end after speaking
                    if agent.should_end():
                        print("[ResponderAgent] Max turns reached after speaking, ending")
                        break
    finally:
        # Clean up VAD resources
        feed_task.cancel()
        try:
            await feed_task
        except asyncio.CancelledError:
            pass
        await vad_stream.aclose()

        # Log turn metrics
        print(f"[ResponderAgent] Turn metrics: {turn_manager.get_metrics()}")

        # Save full conversation recording locally
        if conversation_audio:
            debug_dir = os.path.join(os.getcwd(), "debug_audio")
            os.makedirs(debug_dir, exist_ok=True)
            conv_filename = f"{debug_dir}/conversation_{session_id[:8]}_responder.wav"
            combined_recv = b"".join(conversation_audio)
            wav_buffer = io.BytesIO()
            with wave.open(wav_buffer, "wb") as wav_file:
                wav_file.setnchannels(1)
                wav_file.setsampwidth(2)
                wav_file.setframerate(LIVEKIT_SAMPLE_RATE)
                wav_file.writeframes(combined_recv)
            with open(conv_filename, "wb") as f:
                f.write(wav_buffer.getvalue())
            duration = len(combined_recv) / (LIVEKIT_SAMPLE_RATE * 2)
            print(f"[ResponderAgent] Saved conversation recording: {conv_filename} (~{duration:.1f}s)")

        # Upload full conversation recording to Cloudinary
        if is_cloudinary_configured() and conversation_audio:
            try:
                combined_conv = b"".join(conversation_audio)
                duration_secs = len(combined_conv) / (LIVEKIT_SAMPLE_RATE * 2)
                print(f"[ResponderAgent] Uploading conversation recording (~{duration_secs:.1f}s)...")
                wav_buffer = io.BytesIO()
                with wave.open(wav_buffer, "wb") as wav_file:
                    wav_file.setnchannels(1)
                    wav_file.setsampwidth(2)
                    wav_file.setframerate(LIVEKIT_SAMPLE_RATE)
                    wav_file.writeframes(combined_conv)
                wav_data = wav_buffer.getvalue()
                upload_result = await upload_audio(wav_data, session_id, role="responder_conversation")
                if upload_result:
                    print(f"[ResponderAgent] Conversation recording uploaded: {upload_result.get('secure_url')}")
            except Exception as e:
                print(f"[ResponderAgent] Failed to upload conversation recording: {e}")

    print("[ResponderAgent] Conversation ended")


async def run_responder_agent(session_id: str) -> None:
    """Main function to run the support agent (legacy local mode)."""
    print(f"[ResponderAgent] Starting for session: {session_id}")

    config = get_config()

    # Fetch agent config from Voila API
    print("[ResponderAgent] Fetching agent config...")
    try:
        agent_config = await fetch_agent_config(session_id, config["voila_api_url"])
        system_prompt = agent_config.get("systemPrompt", DEFAULT_SYSTEM_PROMPT)
        room_name = agent_config["roomName"]
        agent_token = agent_config["agentToken"]
        print(f"[ResponderAgent] Config loaded - Room: {room_name}")
    except Exception as e:
        print(f"[ResponderAgent] Failed to fetch config: {e}")
        return

    # Connect to LiveKit room
    print(f"[ResponderAgent] Connecting to room: {room_name}")
    room = rtc.Room()

    @room.on("participant_connected")
    def on_participant_connected(participant: rtc.RemoteParticipant):
        print(f"[ResponderAgent] Participant joined: {participant.identity}")

    @room.on("participant_disconnected")
    def on_participant_disconnected(participant: rtc.RemoteParticipant):
        print(f"[ResponderAgent] Participant left: {participant.identity}")

    await room.connect(config["livekit_url"], agent_token)
    print("[ResponderAgent] Connected to room!")

    try:
        await run_responder_agent_in_room(session_id, config, system_prompt, room, send_ready_signal=True)
    finally:
        await room.disconnect()
        print("[ResponderAgent] Disconnected from room")


async def entrypoint(ctx: JobContext):
    """
    LiveKit Agents SDK entrypoint — called when dispatched to a room.

    The room is NOT connected yet — we must call ctx.connect() first.
    """
    print(f"[ResponderAgent] Worker entrypoint called for room: {ctx.room.name}")

    # Connect to the room (required before accessing local_participant)
    await ctx.connect(auto_subscribe=AutoSubscribe.SUBSCRIBE_ALL)
    print(f"[ResponderAgent] Connected to room: {ctx.room.name}")

    # Extract session_id from room name (format: voila-test-{session_id})
    session_id = ctx.room.name.replace("voila-test-", "")
    print(f"[ResponderAgent] Session ID: {session_id}")

    config = get_config()

    # Fetch agent config from Voila API
    print("[ResponderAgent] Fetching agent config...")
    try:
        agent_config = await fetch_agent_config(session_id, config["voila_api_url"])
        system_prompt = agent_config.get("systemPrompt", DEFAULT_SYSTEM_PROMPT)
        print(f"[ResponderAgent] Config loaded")
    except Exception as e:
        print(f"[ResponderAgent] Failed to fetch config: {e}, using default prompt")
        system_prompt = DEFAULT_SYSTEM_PROMPT

    # Run conversation in the connected room
    # In worker mode, both agents are dispatched simultaneously, so skip READY signal
    await run_responder_agent_in_room(
        session_id,
        config,
        system_prompt,
        ctx.room,
        send_ready_signal=False,
    )


def main():
    """Main entry point — dual mode: local (with --session-id) or worker (with start/dev)."""
    # Check if running in worker mode (livekit-agents CLI commands)
    if len(sys.argv) > 1 and sys.argv[1] in ("start", "dev", "download-files"):
        # Worker mode: let livekit-agents CLI handle everything
        print("[ResponderAgent] Running in WORKER mode")
        cli.run_app(
            WorkerOptions(
                entrypoint_fnc=entrypoint,
                agent_name="voila-support",
            )
        )
    elif "--session-id" in sys.argv:
        # Legacy local mode: spawn per session
        parser = argparse.ArgumentParser(description="Support Agent for Voila")
        parser.add_argument("--session-id", required=True, help="Voila session ID for local mode")
        args = parser.parse_args()

        print("[ResponderAgent] Running in LOCAL mode")
        asyncio.run(run_responder_agent(args.session_id))
    else:
        # No args - show help
        print("Usage:")
        print("  Worker mode: python main.py start")
        print("  Local mode:  python main.py --session-id <session-id>")
        sys.exit(1)


if __name__ == "__main__":
    main()

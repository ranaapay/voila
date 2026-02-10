#!/usr/bin/env python3
"""
Voila Test Caller Agent - Scenario-based voice agent testing.

This is the TEST agent that:
1. Fetches test scenario from Voila (persona, goal, initial message)
2. Calls the Responder Agent (agent under test) with the scenario
3. Acts as the caller based on the scenario's persona and goals
4. Tracks conversation progress and reports to Voila

Uses:
- Deepgram Nova 2 for STT (transcribing responder's speech)
- Groq Llama 3.1 for generating scenario-driven responses
- Freya TTS for speaking as the test caller

Usage:
    python main.py --session-id <session-id>
"""

# Early startup print for debugging
print("[CallerAgent] Module loading...")

import argparse
import asyncio
import io
import os
import sys
import time
import wave
from typing import Optional

import numpy as np
from dotenv import load_dotenv
from livekit import rtc
from livekit.agents import AutoSubscribe, JobContext, WorkerOptions, cli
from livekit.agents.voice import AgentSession
from livekit.plugins import deepgram, silero
from openai import AsyncOpenAI

from config import Config
from conversation_manager import ConversationManager
from persona_handler import Scenario, build_system_prompt, fetch_scenario
from tts_falai import FalAITTS
from cloudinary_upload import is_cloudinary_configured, upload_audio


class LatencyTracker:
    """Track latency at each pipeline stage."""

    def __init__(self):
        self.timestamps: dict[str, float] = {}
        self.turn_count = 0

    def mark(self, event: str) -> None:
        """Mark a timestamp for an event."""
        self.timestamps[event] = time.time()

    def log_turn_latency(self) -> None:
        """Calculate and log latency breakdown for this turn."""
        self.turn_count += 1

        if not self.timestamps:
            return

        # Calculate stage latencies
        latencies = {}

        # STT latency
        if "stt_start" in self.timestamps and "stt_complete" in self.timestamps:
            latencies["stt_ms"] = (
                self.timestamps["stt_complete"] - self.timestamps["stt_start"]
            ) * 1000

        # LLM latency
        if "llm_start" in self.timestamps and "llm_complete" in self.timestamps:
            latencies["llm_ms"] = (
                self.timestamps["llm_complete"] - self.timestamps["llm_start"]
            ) * 1000

        # TTS latency
        if "tts_start" in self.timestamps and "tts_complete" in self.timestamps:
            latencies["tts_ms"] = (
                self.timestamps["tts_complete"] - self.timestamps["tts_start"]
            ) * 1000

        # Audio publish latency
        if (
            "audio_publish_start" in self.timestamps
            and "audio_publish_complete" in self.timestamps
        ):
            latencies["publish_ms"] = (
                self.timestamps["audio_publish_complete"]
                - self.timestamps["audio_publish_start"]
            ) * 1000

        # Total response time
        if "utterance_detected" in self.timestamps and "audio_publish_complete" in self.timestamps:
            latencies["total_ms"] = (
                self.timestamps["audio_publish_complete"]
                - self.timestamps["utterance_detected"]
            ) * 1000

        # Log results
        if latencies:
            print(f"[Latency] Turn {self.turn_count}: {latencies}")

        # Reset for next turn
        self.timestamps = {}

    def get_stats(self) -> dict:
        """Get current timestamp stats."""
        return {"turn_count": self.turn_count, "timestamps": self.timestamps.copy()}


class CallerAgent:
    """
    A simulated caller agent that converses with the agent under test.

    This agent:
    1. Fetches scenario/persona data from Voila API
    2. Speaks the initial message
    3. Listens to the agent's response
    4. Generates contextual replies based on persona
    5. Continues until goal is reached or max turns hit
    """

    def __init__(
        self,
        session_id: str,
        scenario: Scenario,
        config: Config,
    ):
        self.session_id = session_id
        self.scenario = scenario
        self.config = config
        self.system_prompt = build_system_prompt(scenario)
        self.conv_manager = ConversationManager(
            session_id=session_id,
            max_turns=scenario.max_turns,
            api_url=config.voila_api_url,
        )
        self.conversation_history: list[dict] = []
        self.latency_tracker = LatencyTracker()
        self.session_audio: list[bytes] = []  # Collect all TTS audio for session recording

        # Initialize OpenAI client pointing to Groq
        self.llm_client = AsyncOpenAI(
            api_key=config.groq_api_key,
            base_url="https://api.groq.com/openai/v1",
        )

        # Initialize TTS
        self.tts = FalAITTS(
            model=config.fal_tts_model,
            api_key=config.fal_api_key,
        )

    async def generate_response(self, agent_message: str) -> str:
        """
        Generate a caller response based on the agent's message.

        Args:
            agent_message: What the agent said

        Returns:
            The caller's response
        """
        # Add agent message to history
        self.conversation_history.append({"role": "user", "content": agent_message})

        # Build messages with explicit reminder about the last thing said
        messages = [
            {"role": "system", "content": self.system_prompt},
            *self.conversation_history,
        ]

        # Add a final user message emphasizing the need to respond to what was just said
        if len(self.conversation_history) > 0:
            last_msg = self.conversation_history[-1]["content"]
            messages.append({
                "role": "user",
                "content": f"Remember: The agent just said: \"{last_msg}\". Your response MUST directly address this. What do you say next as the caller?"
            })

        # Generate response
        self.latency_tracker.mark("llm_start")
        response = await self.llm_client.chat.completions.create(
            model=self.config.groq_model,
            messages=messages,
            max_tokens=100,
            temperature=0.8,
        )
        self.latency_tracker.mark("llm_complete")

        caller_response = response.choices[0].message.content or ""

        # Check for conversation end marker
        if self.conv_manager.check_end_marker(caller_response):
            print("[CallerAgent] Detected [CONVERSATION_END] marker in response")
            self.conv_manager.ended = True
            self.conv_manager.end_reason = "goal_achieved"

        # Add to history (keep the marker in history for context)
        self.conversation_history.append({"role": "assistant", "content": caller_response})

        return caller_response


async def run_caller_agent(session_id: str, config: Config) -> None:
    """
    Main function to run the caller agent.

    Args:
        session_id: The Voila session ID
        config: Configuration object
    """
    print(f"[CallerAgent] Starting for session: {session_id}")

    # Fetch scenario from Voila
    print("[CallerAgent] Fetching scenario...")
    scenario = await fetch_scenario(session_id, config.voila_api_url)
    print(f"[CallerAgent] Scenario loaded - Goal: {scenario.goal}")

    # Create the caller agent
    agent = CallerAgent(session_id, scenario, config)

    # State for conversation loop
    agent_audio_track: rtc.RemoteAudioTrack | None = None
    audio_buffer: list[rtc.AudioFrame] = []
    is_agent_speaking = False
    silence_frames = 0
    SILENCE_THRESHOLD = 15  # ~300ms of silence at 20ms frames (faster response)

    # Connect to LiveKit room
    print(f"[CallerAgent] Connecting to room: {scenario.room_name}")
    room = rtc.Room()

    # Track if responder is ready (signaled via data channel)
    responder_ready = asyncio.Event()

    # Event handlers for debugging
    @room.on("participant_connected")
    def on_participant_connected(participant: rtc.RemoteParticipant):
        print(f"[CallerAgent] Participant joined: {participant.identity}")

    @room.on("data_received")
    def on_data_received(data: rtc.DataPacket):
        nonlocal responder_ready
        try:
            message = data.data.decode("utf-8") if isinstance(data.data, bytes) else str(data.data)
            print(f"[CallerAgent] Data received: {message}")
            if "RESPONDER_READY" in message:
                print("[CallerAgent] Responder signaled READY!")
                responder_ready.set()
        except Exception as e:
            print(f"[CallerAgent] Error handling data: {e}")

    @room.on("participant_disconnected")
    def on_participant_disconnected(participant: rtc.RemoteParticipant):
        print(f"[CallerAgent] Participant left: {participant.identity}")

    @room.on("track_published")
    def on_track_published(
        publication: rtc.RemoteTrackPublication, participant: rtc.RemoteParticipant
    ):
        print(
            f"[CallerAgent] Track published by {participant.identity}: "
            f"{publication.kind} (sid: {publication.sid})"
        )

    @room.on("track_subscribed")
    def on_track_subscribed(
        track: rtc.Track,
        publication: rtc.RemoteTrackPublication,
        participant: rtc.RemoteParticipant,
    ):
        nonlocal agent_audio_track
        print(
            f"[CallerAgent] Subscribed to track from {participant.identity}: "
            f"{track.kind} (sid: {track.sid})"
        )
        if track.kind == rtc.TrackKind.KIND_AUDIO:
            agent_audio_track = track
            print(f"[CallerAgent] Got agent's audio track!")

    @room.on("track_unsubscribed")
    def on_track_unsubscribed(
        track: rtc.Track,
        publication: rtc.RemoteTrackPublication,
        participant: rtc.RemoteParticipant,
    ):
        nonlocal agent_audio_track
        print(f"[CallerAgent] Unsubscribed from track: {track.sid}")
        if track == agent_audio_track:
            agent_audio_track = None

    await room.connect(
        config.livekit_url,
        scenario.caller_token,
        options=rtc.RoomOptions(
            auto_subscribe=True,
        ),
    )
    print("[CallerAgent] Connected to room")

    # Log existing participants
    for participant in room.remote_participants.values():
        print(f"[CallerAgent] Existing participant: {participant.identity}")
        for pub in participant.track_publications.values():
            print(f"  - Track: {pub.kind} (subscribed: {pub.subscribed})")

    # Set up audio source for publishing our speech
    audio_source = rtc.AudioSource(sample_rate=24000, num_channels=1)
    track = rtc.LocalAudioTrack.create_audio_track("caller-audio", audio_source)
    options = rtc.TrackPublishOptions(source=rtc.TrackSource.SOURCE_MICROPHONE)
    await room.local_participant.publish_track(track, options)
    print("[CallerAgent] Published audio track")

    # Wait for user's agent to join and publish their audio track
    print("[CallerAgent] Waiting for user's agent to join and publish audio...")
    wait_time = 0
    max_wait = 30  # Increased from 15 to 30 seconds

    while agent_audio_track is None and wait_time < max_wait:
        await asyncio.sleep(0.5)
        wait_time += 0.5

        # Log progress every 5 seconds
        if int(wait_time) % 5 == 0 and wait_time == int(wait_time):
            print(f"[CallerAgent] Still waiting for user's agent... ({int(wait_time)}s / {max_wait}s)")

    if agent_audio_track is None:
        print(f"[CallerAgent] ERROR: User's agent did not publish audio within {max_wait} seconds")
        # Don't report this as a transcript turn - just disconnect
        await room.disconnect()
        return

    print("[CallerAgent] User's agent connected! Waiting for READY signal...")

    # Wait for the responder to signal it's ready (audio stream created and listening)
    try:
        await asyncio.wait_for(responder_ready.wait(), timeout=10.0)
        print("[CallerAgent] Received READY signal from responder!")
    except asyncio.TimeoutError:
        print("[CallerAgent] WARNING: Timed out waiting for READY signal, proceeding anyway...")

    # Small additional delay to ensure everything is truly ready
    await asyncio.sleep(0.3)

    print("[CallerAgent] Starting conversation...")

    # NOW speak initial message (responder has confirmed it's listening)
    if scenario.initial_message:
        print(f"[CallerAgent] Speaking initial message: {scenario.initial_message}")
        await speak(agent, audio_source, scenario.initial_message)
        await agent.conv_manager.report_turn("caller", scenario.initial_message)
        print("[CallerAgent] Initial message sent!")
    else:
        print("[CallerAgent] No initial message specified")

    # Set up audio stream to receive agent's audio
    audio_stream = rtc.AudioStream(agent_audio_track)

    print("[CallerAgent] Listening for agent's response...")

    # Conversation loop - listen to agent, transcribe, respond
    async for frame_event in audio_stream:
        frame = frame_event.frame

        # Detect if this frame contains speech (simple energy-based VAD)
        samples = np.frombuffer(frame.data, dtype=np.int16)
        energy = np.sqrt(np.mean(samples.astype(np.float32) ** 2))

        if energy > 300:  # Speech detected (lowered threshold for better sensitivity)
            is_agent_speaking = True
            silence_frames = 0
            audio_buffer.append(frame)
        elif is_agent_speaking:
            silence_frames += 1
            audio_buffer.append(frame)

            # End of utterance detected
            if silence_frames >= SILENCE_THRESHOLD:
                agent.latency_tracker.mark("utterance_detected")
                print(
                    f"[CallerAgent] Agent finished speaking, "
                    f"collected {len(audio_buffer)} frames"
                )

                # Transcribe the collected audio
                agent.latency_tracker.mark("stt_start")
                agent_text = await transcribe_audio(audio_buffer, config)
                agent.latency_tracker.mark("stt_complete")

                if agent_text:
                    print(f"[CallerAgent] Agent said: {agent_text}")
                    await agent.conv_manager.report_turn("agent", agent_text)

                    # Check if conversation should end (from API 400 or max turns)
                    if agent.conv_manager.ended:
                        print("[CallerAgent] Session ended by API, stopping")
                        break
                    if agent.conv_manager.should_end:
                        print("[CallerAgent] Max turns reached, ending")
                        break

                    # Generate and speak response (LLM timing is inside generate_response)
                    response = await agent.generate_response(agent_text)
                    print(f"[CallerAgent] Responding: {response}")

                    # Speak response (TTS timing is inside speak function)
                    await speak(agent, audio_source, response)
                    await agent.conv_manager.report_turn("caller", response)

                    # Log latency breakdown for this turn
                    agent.latency_tracker.log_turn_latency()

                    # Check if we should end after this turn
                    if agent.conv_manager.ended or agent.conv_manager.should_end:
                        print(f"[CallerAgent] Ending after turn: ended={agent.conv_manager.ended}, should_end={agent.conv_manager.should_end}")
                        break

                # Reset state
                audio_buffer = []
                is_agent_speaking = False
                silence_frames = 0

        # Check if we should end
        if agent.conv_manager.ended or agent.conv_manager.should_end:
            break

    print(f"[CallerAgent] Conversation ended: {agent.conv_manager.end_reason}")

    # Upload complete session recording to Cloudinary
    if is_cloudinary_configured() and agent.session_audio:
        print(f"[CallerAgent] Uploading session recording ({len(agent.session_audio)} utterances)...")
        combined_pcm = b"".join(agent.session_audio)

        # Create WAV with proper header
        wav_buffer = io.BytesIO()
        with wave.open(wav_buffer, "wb") as wav_file:
            wav_file.setnchannels(1)
            wav_file.setsampwidth(2)  # 16-bit
            wav_file.setframerate(24000)
            wav_file.writeframes(combined_pcm)

        wav_data = wav_buffer.getvalue()
        duration_secs = len(combined_pcm) / (24000 * 2)  # 24kHz, 16-bit mono
        print(f"[CallerAgent] Session audio: {len(wav_data)} bytes, ~{duration_secs:.1f} seconds")

        upload_result = await upload_audio(wav_data, agent.session_id, role="caller_session")
        if upload_result:
            print(f"[CallerAgent] Session recording uploaded: {upload_result.get('secure_url')}")

    # Cleanup
    await room.disconnect()
    print("[CallerAgent] Disconnected from room")


async def transcribe_audio(frames: list[rtc.AudioFrame], config: Config) -> str:
    """
    Transcribe audio frames using Deepgram.

    Args:
        frames: List of audio frames to transcribe
        config: Configuration with API keys

    Returns:
        Transcribed text
    """
    if not frames:
        return ""

    try:
        # Concatenate all frames into one PCM buffer
        pcm_data = b"".join(f.data for f in frames)

        # Get sample rate from first frame
        sample_rate = frames[0].sample_rate

        # Convert to WAV format for Deepgram
        wav_buffer = io.BytesIO()
        with wave.open(wav_buffer, "wb") as wav_file:
            wav_file.setnchannels(1)
            wav_file.setsampwidth(2)  # 16-bit
            wav_file.setframerate(sample_rate)
            wav_file.writeframes(pcm_data)

        wav_data = wav_buffer.getvalue()

        # Send to Deepgram
        import httpx

        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://api.deepgram.com/v1/listen",
                headers={
                    "Authorization": f"Token {config.deepgram_api_key}",
                    "Content-Type": "audio/wav",
                },
                params={
                    "model": "nova-2",
                    "language": "en",
                    "smart_format": "true",
                },
                content=wav_data,
                timeout=30.0,
            )
            response.raise_for_status()
            result = response.json()

        # Extract transcript
        transcript = (
            result.get("results", {})
            .get("channels", [{}])[0]
            .get("alternatives", [{}])[0]
            .get("transcript", "")
        )

        return transcript.strip()

    except Exception as e:
        print(f"[CallerAgent] Transcription error: {e}")
        return ""


async def process_wav_chunk(wav_data: bytes, audio_source: rtc.AudioSource, target_rate: int = 24000) -> int:
    """
    Process WAV audio data and publish to LiveKit.

    Args:
        wav_data: WAV audio bytes
        audio_source: LiveKit audio source
        target_rate: Target sample rate

    Returns:
        Number of samples published
    """
    # Decode WAV bytes
    with wave.open(io.BytesIO(wav_data), "rb") as wav_file:
        sample_rate = wav_file.getframerate()
        num_channels = wav_file.getnchannels()
        pcm_data = wav_file.readframes(wav_file.getnframes())

    # Convert to int16 numpy array
    samples = np.frombuffer(pcm_data, dtype=np.int16)

    # If stereo, convert to mono by averaging channels
    if num_channels == 2:
        samples = samples.reshape(-1, 2).mean(axis=1).astype(np.int16)

    # Resample if needed (audio_source expects 24kHz)
    if sample_rate != target_rate:
        # Simple linear interpolation resampling
        original_length = len(samples)
        target_length = int(original_length * target_rate / sample_rate)
        indices = np.linspace(0, original_length - 1, target_length)
        samples = np.interp(indices, np.arange(original_length), samples).astype(
            np.int16
        )

    # Push audio in chunks (20ms frames = 480 samples at 24kHz)
    frame_size = 480
    for i in range(0, len(samples), frame_size):
        chunk = samples[i : i + frame_size]
        if len(chunk) < frame_size:
            # Pad the last chunk with zeros
            chunk = np.pad(chunk, (0, frame_size - len(chunk)))

        frame = rtc.AudioFrame(
            data=chunk.tobytes(),
            sample_rate=target_rate,
            num_channels=1,
            samples_per_channel=frame_size,
        )
        await audio_source.capture_frame(frame)

    return len(samples)


async def speak(agent: CallerAgent, audio_source: rtc.AudioSource, text: str) -> None:
    """
    Synthesize and publish speech to LiveKit using streaming for lower latency.

    Args:
        agent: The caller agent
        audio_source: LiveKit audio source
        text: Text to speak
    """
    try:
        # Use streaming for lower latency - start playing as chunks arrive
        print(f"[speak] Starting TTS for: {text[:50]}...")
        agent.latency_tracker.mark("tts_start")
        total_samples = 0
        first_chunk = True
        all_audio = []  # Collect for debug saving

        print(f"[speak] Calling agent.tts.stream()...")
        async for audio_chunk in agent.tts.stream(text):
            if first_chunk:
                agent.latency_tracker.mark("tts_first_chunk")
                agent.latency_tracker.mark("audio_publish_start")
                first_chunk = False

            all_audio.append(audio_chunk)

            # Process and publish this chunk immediately
            if audio_chunk and len(audio_chunk) > 44:  # Has content beyond WAV header
                try:
                    samples = await process_wav_chunk(audio_chunk, audio_source)
                    total_samples += samples
                except Exception as e:
                    # May fail if chunk is raw PCM without WAV header
                    # In that case, publish raw samples
                    samples = np.frombuffer(audio_chunk, dtype=np.int16)
                    frame_size = 480
                    for i in range(0, len(samples), frame_size):
                        chunk = samples[i : i + frame_size]
                        if len(chunk) < frame_size:
                            chunk = np.pad(chunk, (0, frame_size - len(chunk)))
                        frame = rtc.AudioFrame(
                            data=chunk.tobytes(),
                            sample_rate=24000,
                            num_channels=1,
                            samples_per_channel=frame_size,
                        )
                        await audio_source.capture_frame(frame)
                    total_samples += len(samples)

        agent.latency_tracker.mark("tts_complete")
        agent.latency_tracker.mark("audio_publish_complete")

        # Save audio for debugging if DEBUG_AUDIO is set
        if os.environ.get("DEBUG_AUDIO") and all_audio:
            debug_dir = os.path.join(os.getcwd(), "debug_audio")
            os.makedirs(debug_dir, exist_ok=True)
            timestamp = int(asyncio.get_event_loop().time() * 1000)
            filename = f"{debug_dir}/tts_{agent.session_id[:8]}_{timestamp}.wav"

            # Combine all audio chunks
            raw_audio = b"".join(all_audio)

            # Check if it's already a WAV file (starts with RIFF header)
            if raw_audio[:4] == b"RIFF":
                with open(filename, "wb") as f:
                    f.write(raw_audio)
            else:
                # It's raw PCM - create WAV file with proper header
                # Freya TTS returns 24kHz mono 16-bit audio
                with wave.open(filename, "wb") as wav_file:
                    wav_file.setnchannels(1)
                    wav_file.setsampwidth(2)  # 16-bit
                    wav_file.setframerate(24000)
                    wav_file.writeframes(raw_audio)

            print(f"[CallerAgent] Saved debug audio: {filename} ({len(raw_audio)} bytes)")

        # Collect audio for session-wide recording (uploaded at end)
        if all_audio:
            raw_audio = b"".join(all_audio)
            # Strip WAV header if present (we'll add one header at the end)
            if raw_audio[:4] == b"RIFF":
                raw_audio = raw_audio[44:]  # Skip WAV header
            agent.session_audio.append(raw_audio)

        print(f"[CallerAgent] Published {total_samples} samples of audio (streaming)")

    except Exception as e:
        print(f"[CallerAgent] TTS/publish error: {e}")


def main():
    """Main entry point."""
    load_dotenv(".env.local")
    load_dotenv(".env")

    parser = argparse.ArgumentParser(description="Voila Caller Agent")
    parser.add_argument(
        "--session-id",
        required=True,
        help="Voila session ID to join",
    )
    args = parser.parse_args()

    # Load and validate config
    try:
        config = Config.from_env()
        config.validate()
    except (KeyError, ValueError) as e:
        print(f"Configuration error: {e}", file=sys.stderr)
        sys.exit(1)

    # Run the agent
    asyncio.run(run_caller_agent(args.session_id, config))


if __name__ == "__main__":
    main()

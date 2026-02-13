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
import json
import os
import re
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

        # Shared HTTP client (reused across turns to avoid TCP+TLS overhead)
        self.http_client = httpx.AsyncClient(timeout=30.0)

        # Initialize clients
        self.tts = FalAITTS(
            model=config.get("fal_tts_model", "freya-mypsdi253hbk/freya-tts/stream"),
            voice="ali",
            api_key=config["fal_api_key"],
            http_client=self.http_client,
        )

        self.turn_count = 0
        self.max_turns = 20

    async def transcribe(self, audio_data: bytes, sample_rate: int = 48000, context: str = "") -> str:
        """Transcribe audio using Freya STT (fal.ai)."""
        try:
            # Send audio at native sample rate — Whisper handles resampling internally.
            # Avoids double resampling artifacts (TTS 16k → LiveKit 48k → STT 16k).
            wav_buffer = io.BytesIO()
            with wave.open(wav_buffer, "wb") as wav_file:
                wav_file.setnchannels(1)
                wav_file.setsampwidth(2)  # 16-bit
                wav_file.setframerate(sample_rate)
                wav_file.writeframes(audio_data)

            wav_bytes = wav_buffer.getvalue()

            stt_params = {
                "model": "whisper-trt",
                "language": "tr",
                "response_format": "json",
            }
            if context:
                stt_params["prompt"] = context

            response = await self.http_client.post(
                "https://fal.run/freya-mypsdi253hbk/freya-stt/audio/transcriptions",
                headers={
                    "Authorization": f"Key {self.config['fal_api_key']}",
                },
                files={"file": ("audio.wav", wav_bytes, "audio/wav")},
                data=stt_params,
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
        """Generate a response using OpenAI GPT-4o direct."""
        self.conversation_history.append({"role": "user", "content": caller_message})
        self.turn_count += 1

        # Build messages array for OpenAI-compatible endpoint
        messages = []
        for msg in self.conversation_history:
            messages.append({"role": msg["role"], "content": msg["content"]})

        llm_model = self.config.get("llm_model", "gpt-4o")

        response = await self.http_client.post(
            "https://api.openai.com/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {self.config['openai_api_key']}",
                "Content-Type": "application/json",
            },
            json={
                "model": llm_model,
                "messages": messages,
                "max_tokens": 100,
                "temperature": 0.7,
            },
        )
        response.raise_for_status()
        result = response.json()

        # Parse response: OpenAI format (choices) with fallback to fal format (output)
        if "choices" in result and result["choices"]:
            assistant_response = result["choices"][0].get("message", {}).get("content", "")
        else:
            assistant_response = result.get("output", "")
        self.conversation_history.append({"role": "assistant", "content": assistant_response})

        return assistant_response

    async def stream_llm_response(self, caller_message: str):
        """Stream LLM response tokens from OpenAI direct (SSE format).

        Async generator that yields individual token strings as they arrive.
        After all tokens are yielded, the full response is added to conversation_history.
        """
        self.conversation_history.append({"role": "user", "content": caller_message})
        self.turn_count += 1

        # Build messages array for OpenAI-compatible endpoint
        messages = []
        for msg in self.conversation_history:
            messages.append({"role": msg["role"], "content": msg["content"]})

        llm_model = self.config.get("llm_model", "gpt-4o")

        full_response = ""
        async with self.http_client.stream(
            "POST",
            "https://api.openai.com/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {self.config['openai_api_key']}",
                "Content-Type": "application/json",
            },
            json={
                "model": llm_model,
                "messages": messages,
                "max_tokens": 100,
                "temperature": 0.7,
                "stream": True,
            },
        ) as response:
            response.raise_for_status()
            async for line in response.aiter_lines():
                if not line.startswith("data: "):
                    continue
                payload = line[len("data: "):]
                if payload.strip() == "[DONE]":
                    break
                try:
                    chunk = json.loads(payload)
                    token = chunk.get("choices", [{}])[0].get("delta", {}).get("content", "")
                    if token:
                        full_response += token
                        yield token
                except Exception:
                    continue

        self.conversation_history.append({"role": "assistant", "content": full_response})

    async def synthesize_speech(self, text: str) -> bytes:
        """Convert text to speech using Freya TTS."""
        return await self.tts.synthesize(text)

    async def stream_speech(self, text: str):
        """Stream speech synthesis for lower latency."""
        async for chunk in self.tts.stream(text):
            yield chunk

    async def correct_stt(self, raw_text: str, context: str) -> str:
        """Use LLM to fix garbled Turkish STT output."""
        if not raw_text or len(raw_text) < 5:
            return raw_text

        # Truncate context to max 150 chars to prevent model confusion
        short_context = context[:150].strip() if context else ""

        # Dynamic max_tokens: proportional to input, capped
        max_tok = min(max(len(raw_text) * 2, 30), 120)

        correction_messages = [
            {
                "role": "system",
                "content": (
                    "Türkçe STT düzeltici. Girdi olarak kısa bir STT çıktısı alıyorsun. "
                    "Yanlış kelimeleri düzelt, anlamı koru. "
                    "SADECE düzeltilmiş kısa metni yaz. Bağlamı veya açıklama YAZMA. "
                    "Çıktın girdiden uzun OLMAMALI."
                ),
            },
            {
                "role": "user",
                "content": f"Konu: {short_context}\n\nSTT: {raw_text}",
            },
        ]

        def _validate_correction(corrected: str) -> str | None:
            """Return corrected text only if it's reasonable length."""
            if not corrected or len(corrected) < 3:
                return None
            # Reject if output is more than 2.5x the input length — model likely dumped context
            if len(corrected) > len(raw_text) * 2.5 + 20:
                print(f"[ResponderAgent] STT correction too long ({len(corrected)} vs {len(raw_text)}), discarding")
                return None
            # Strip common prefixes the model might add
            for prefix in ["Düzeltilmiş metin:", "Düzeltme:", "Düzelt:"]:
                if corrected.startswith(prefix):
                    corrected = corrected[len(prefix):].strip()
            return corrected

        # Try Groq first
        try:
            response = await self.http_client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {self.config['groq_api_key']}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": self.config.get("stt_correction_model", "llama-3.1-8b-instant"),
                    "messages": correction_messages,
                    "max_tokens": max_tok,
                    "temperature": 0.1,
                },
                timeout=10.0,
            )
            response.raise_for_status()
            result = response.json()
            if "choices" in result and result["choices"]:
                corrected = result["choices"][0].get("message", {}).get("content", "").strip()
                validated = _validate_correction(corrected)
                if validated:
                    if validated != raw_text:
                        print(f"[ResponderAgent] STT corrected: '{raw_text}' → '{validated}'")
                    return validated
        except Exception as e:
            print(f"[ResponderAgent] Groq STT correction failed, trying OpenAI fallback")
            # Fallback to OpenAI
            try:
                response = await self.http_client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {self.config['openai_api_key']}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": "gpt-4o-mini",
                        "messages": correction_messages,
                        "max_tokens": max_tok,
                        "temperature": 0.1,
                    },
                    timeout=10.0,
                )
                response.raise_for_status()
                result = response.json()
                if "choices" in result and result["choices"]:
                    corrected = result["choices"][0].get("message", {}).get("content", "").strip()
                    validated = _validate_correction(corrected)
                    if validated:
                        if validated != raw_text:
                            print(f"[ResponderAgent] STT corrected (OpenAI): '{raw_text}' → '{validated}'")
                        return validated
            except Exception as e2:
                print(f"[ResponderAgent] OpenAI STT correction also failed, using raw: {e2}")

        return raw_text

    def should_end(self) -> bool:
        """Check if conversation should end."""
        return self.turn_count >= self.max_turns


async def fetch_agent_config(session_id: str, api_url: str, http_client: httpx.AsyncClient | None = None) -> dict:
    """Fetch agent configuration from Voila API."""
    url = f"{api_url}/api/realtime/agent/config"

    client = http_client or httpx.AsyncClient(timeout=30.0)
    try:
        response = await client.get(
            url,
            params={"sessionId": session_id},
            timeout=30.0,
        )
        response.raise_for_status()
        return response.json()
    finally:
        if not http_client:
            await client.aclose()


async def report_turn(session_id: str, api_url: str, role: str, content: str, http_client: httpx.AsyncClient | None = None) -> dict:
    """Report a conversation turn to Voila.

    Returns:
        dict with status: "active", "ended", or "error"
    """
    url = f"{api_url}/api/realtime/agent/transcript"

    try:
        client = http_client or httpx.AsyncClient(timeout=10.0)
        try:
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
        finally:
            if not http_client:
                await client.aclose()

    except Exception as e:
        print(f"[ResponderAgent] Failed to report turn: {e}")
        return {"status": "error", "reason": str(e)}


async def report_telemetry(session_id: str, api_url: str, turn_data: dict, http_client: httpx.AsyncClient | None = None) -> None:
    """Report per-turn telemetry to Voila for Voila Score calculation."""
    url = f"{api_url}/api/realtime/telemetry"
    try:
        client = http_client or httpx.AsyncClient(timeout=10.0)
        try:
            response = await client.post(
                url,
                json={"sessionId": session_id, "turnTelemetry": turn_data},
                timeout=10.0,
            )
            if response.status_code != 200:
                print(f"[ResponderAgent] Telemetry report failed: {response.status_code}")
        finally:
            if not http_client:
                await client.aclose()
    except Exception as e:
        print(f"[ResponderAgent] Failed to report telemetry: {e}")


async def stream_response_and_speak(agent, audio_source, caller_message):
    """Stream LLM response and speak sentences as they complete."""
    queue = asyncio.Queue()
    full_response = ""

    TARGET_RATE = LIVEKIT_SAMPLE_RATE
    FRAME_SIZE = int(TARGET_RATE * 0.02)  # 960 samples = 20ms at 48kHz

    async def llm_producer():
        nonlocal full_response
        sentence_buf = ""
        async for token in agent.stream_llm_response(caller_message):
            full_response += token
            sentence_buf += token
            # Split on sentence boundaries, or clause boundaries when buffer is long
            should_split = re.search(r'[.!?]\s', sentence_buf)
            if not should_split and len(sentence_buf) > 25:
                should_split = re.search(r'[,;:]\s', sentence_buf)
            if should_split:
                if re.search(r'[.!?]\s', sentence_buf):
                    match = list(re.finditer(r'[.!?]\s', sentence_buf))
                else:
                    match = list(re.finditer(r'[,;:]\s', sentence_buf))
                if match:
                    last = match[-1]
                    sentence = sentence_buf[:last.end()].strip()
                    sentence_buf = sentence_buf[last.end():]
                    if sentence:
                        await queue.put(sentence)
        if sentence_buf.strip():
            await queue.put(sentence_buf)
        await queue.put(None)

    async def tts_consumer():
        async for audio_chunk in _speak_sentences(agent, queue):
            if audio_chunk and len(audio_chunk) > 0:
                try:
                    if audio_chunk[:4] == b"RIFF":
                        with wave.open(io.BytesIO(audio_chunk), "rb") as wf:
                            src_rate = wf.getframerate()
                            pcm = wf.readframes(wf.getnframes())
                        samples = np.frombuffer(pcm, dtype=np.int16)
                    else:
                        samples = np.frombuffer(audio_chunk, dtype=np.int16)
                        src_rate = TTS_SAMPLE_RATE
                    if src_rate != TARGET_RATE:
                        from scipy.signal import resample
                        target_len = int(len(samples) * TARGET_RATE / src_rate)
                        samples = resample(samples.astype(np.float64), target_len).astype(np.int16)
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

    await asyncio.gather(llm_producer(), tts_consumer())
    return full_response


async def _speak_sentences(agent, queue):
    """Consume sentences from queue and stream TTS audio for each."""
    while True:
        sentence = await queue.get()
        if sentence is None:
            break
        async for chunk in agent.stream_speech(sentence):
            yield chunk


def get_config() -> dict:
    """Load configuration from environment variables."""
    return {
        "voila_api_url": os.environ.get("VOILA_API_URL", "http://localhost:3000"),
        "livekit_url": os.environ["LIVEKIT_URL"],
        "fal_api_key": os.environ["FAL_AI_API_KEY"],
        "openai_api_key": os.environ.get("OPENAI_API_KEY", ""),
        "groq_api_key": os.environ.get("GROQ_API_KEY", ""),
        "fal_tts_model": os.environ.get("FAL_TTS_MODEL", "freya-mypsdi253hbk/freya-tts/stream"),
        "llm_model": os.environ.get("LLM_MODEL", "gpt-4o"),
        "stt_correction_model": os.environ.get("STT_CORRECTION_MODEL", "llama-3.1-8b-instant"),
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
    scenario_context: str = "",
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
        scenario_context: Scenario context for first STT call proper noun recognition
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
                print("[ResponderAgent] Received SHUTDOWN signal, shutting down...")
                shutdown_event.set()
            if "CALLER_END" in message:
                print("[ResponderAgent] Caller signaled end of conversation, shutting down...")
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

    # Pre-warm TTS endpoint (Freya cold start takes 6s)
    async def warmup_tts():
        try:
            async for _ in agent.tts.stream("Merhaba"):
                pass
            print("[ResponderAgent] TTS warmed up")
        except Exception as e:
            print(f"[ResponderAgent] TTS warmup failed: {e}")

    warmup_task = asyncio.create_task(warmup_tts())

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
    turn_manager = TurnManager(role="responder", post_silence_wait_ms=0)

    # Listening gate: cleared while agent is speaking to prevent VAD overlap
    listening_enabled = asyncio.Event()
    listening_enabled.set()

    # Background task: feed audio frames from LiveKit to VAD
    async def feed_vad():
        try:
            async for frame_event in audio_stream:
                if shutdown_event.is_set():
                    break
                if listening_enabled.is_set():
                    vad_stream.push_frame(frame_event.frame)
        except Exception as e:
            print(f"[ResponderAgent] Audio stream ended: {e}")
        finally:
            vad_stream.end_input()

    feed_task = asyncio.create_task(feed_vad())

    # Telemetry tracking
    session_start = time.time()
    turn_index = 0
    prev_turn_end_ms = 0.0
    vad_start_ts = 0.0

    # Conversation loop - process VAD events
    try:
        async for vad_event in vad_stream:
            if shutdown_event.is_set():
                print("[ResponderAgent] Shutdown requested, ending conversation")
                break

            if vad_event.type == VADEventType.START_OF_SPEECH:
                print(f"[ResponderAgent] VAD: Speech started (prob={vad_event.probability:.2f})")
                vad_start_ts = time.time()
                turn_manager.on_other_speech_start()

            elif vad_event.type == VADEventType.END_OF_SPEECH:
                speech_duration = vad_event.speech_duration
                vad_end_ts = time.time()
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

                stt_start_ts = time.time()
                # Build context from recent conversation for better STT accuracy
                if len(agent.conversation_history) > 1:
                    stt_context = " ".join(
                        m["content"] for m in agent.conversation_history[-3:]
                        if m["role"] != "system"
                    )
                else:
                    # First STT call — use scenario context for proper noun recognition
                    stt_context = scenario_context
                caller_text = await agent.transcribe(combined, speech_sample_rate, context=stt_context)
                stt_end_ts = time.time()
                print(f"[ResponderAgent] Transcription result: '{caller_text[:50] if caller_text else 'EMPTY'}...'")

                if caller_text:
                    # Run STT correction and report_turn in parallel (saves ~0.2s)
                    raw_caller_text = caller_text
                    # Only use last turn for STT correction context (keep it short)
                    stt_correction_context = scenario_context[:80]
                    if len(agent.conversation_history) > 1:
                        last_msg = next(
                            (m["content"] for m in reversed(agent.conversation_history) if m["role"] != "system"),
                            ""
                        )
                        stt_correction_context += " " + last_msg[:80]
                    correction_task = asyncio.create_task(
                        agent.correct_stt(raw_caller_text, stt_correction_context)
                    )
                    report_task = asyncio.create_task(
                        report_turn(session_id, config["voila_api_url"], "caller", raw_caller_text, http_client=agent.http_client)
                    )

                    # Wait for correction (needed for LLM input)
                    caller_text = await correction_task
                    print(f"[ResponderAgent] Caller said: {caller_text}")

                    # Wait for report (needed for end detection)
                    turn_result = await report_task

                    # Compute VAD timing (used later in agent telemetry)
                    vad_start_ms = (vad_start_ts - session_start) * 1000
                    vad_end_ms = (vad_end_ts - session_start) * 1000
                    stt_start_ms = (stt_start_ts - session_start) * 1000
                    stt_end_ms = (stt_end_ts - session_start) * 1000

                    # Check if session has ended
                    if turn_result.get("status") == "ended":
                        print("[ResponderAgent] Session ended by API, stopping")
                        break

                    # Check if should end
                    if agent.should_end():
                        print("[ResponderAgent] Max turns reached, ending")
                        break

                    # Stream LLM response and speak sentences as they complete
                    llm_start_ts = time.time()
                    tts_start_ts = llm_start_ts
                    first_tts_chunk = True  # Will be set by timing below
                    listening_enabled.clear()  # Mute VAD while speaking
                    response = await stream_response_and_speak(agent, audio_source, caller_text)
                    tts_end_ts = time.time()
                    llm_end_ts = tts_end_ts
                    tts_first_chunk_ts = llm_start_ts  # Approximate
                    print(f"[ResponderAgent] Responding: {response}")
                    turn_manager.on_self_speech_end()
                    await asyncio.sleep(0.5)  # Cooldown before re-listening
                    listening_enabled.set()  # Re-enable VAD

                    # Report agent turn telemetry
                    llm_start_ms = (llm_start_ts - session_start) * 1000
                    llm_end_ms = (llm_end_ts - session_start) * 1000
                    tts_start_ms = (tts_start_ts - session_start) * 1000
                    tts_first_ms = (tts_first_chunk_ts - session_start) * 1000
                    tts_end_ms = (tts_end_ts - session_start) * 1000
                    playback_end_ms = tts_end_ms
                    total_response_ms = tts_first_ms - vad_end_ms

                    await report_telemetry(session_id, config["voila_api_url"], {
                        "turnIndex": turn_index,
                        "speaker": "agent",
                        "reportedBy": "agent",
                        "vadStartMs": round(vad_start_ms),
                        "vadEndMs": round(vad_end_ms),
                        "sttStartMs": round(stt_start_ms),
                        "sttEndMs": round(stt_end_ms),
                        "llmStartMs": round(llm_start_ms),
                        "llmFirstTokenMs": round(llm_start_ms),
                        "llmEndMs": round(llm_end_ms),
                        "ttsStartMs": round(tts_start_ms),
                        "ttsFirstChunkMs": round(tts_first_ms),
                        "ttsEndMs": round(tts_end_ms),
                        "playbackStartMs": round(tts_first_ms),
                        "playbackEndMs": round(playback_end_ms),
                        "speechDurationMs": round(tts_end_ms - tts_first_ms),
                        "sttLatencyMs": round((stt_end_ts - stt_start_ts) * 1000),
                        "llmLatencyMs": round((llm_end_ts - llm_start_ts) * 1000),
                        "llmTtftMs": round((llm_end_ts - llm_start_ts) * 1000),
                        "ttsLatencyMs": round((tts_end_ts - tts_start_ts) * 1000),
                        "totalResponseMs": round(total_response_ms),
                        "transcript": response,
                        "transcriptConfidence": 1.0,
                        "responseText": response,
                        "responseTokens": 0,
                        "overlapWithPrevMs": 0,
                        "gapFromPrevMs": 0,
                        "wasInterruption": False,
                    }, http_client=agent.http_client)
                    turn_index += 1
                    prev_turn_end_ms = playback_end_ms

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

        # Close shared HTTP client
        await agent.http_client.aclose()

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
        scenario_context = agent_config.get("scenarioContext", "")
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
        await run_responder_agent_in_room(session_id, config, system_prompt, room, send_ready_signal=True, scenario_context=scenario_context)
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
        scenario_context = agent_config.get("scenarioContext", "")
        print(f"[ResponderAgent] Config loaded")
    except Exception as e:
        print(f"[ResponderAgent] Failed to fetch config: {e}, using default prompt")
        system_prompt = DEFAULT_SYSTEM_PROMPT
        scenario_context = ""

    # Run conversation in the connected room
    # In worker mode, both agents are dispatched simultaneously, so skip READY signal
    await run_responder_agent_in_room(
        session_id,
        config,
        system_prompt,
        ctx.room,
        send_ready_signal=False,
        scenario_context=scenario_context,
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

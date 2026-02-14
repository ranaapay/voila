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

Supports two modes:
- Local mode: python main.py --session-id <id>
- Worker mode: python main.py start (registers with LiveKit, receives dispatched jobs)
"""

# Early startup print for debugging (replaced with structured logging after imports)

import argparse
import asyncio
import io
import json
import os
import re
import signal
import sys
import time
import uuid
import wave
from difflib import SequenceMatcher
from typing import Optional

import numpy as np
from scipy.signal import resample_poly
from math import gcd
from dotenv import load_dotenv
from livekit import rtc
from livekit.agents import AutoSubscribe, JobContext, WorkerOptions, cli
from livekit.agents.voice import AgentSession
from livekit.plugins import deepgram, silero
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
from shared.logger import configure_logging, get_logger

# Configure structured logging
configure_logging(service_name="voila-caller")
logger = get_logger(__name__)

# Log module loaded
logger.info("module_loaded", service="voila-caller")

from config import Config
from conversation_manager import ConversationManager
from persona_handler import Scenario, build_system_prompt, fetch_scenario
from tts_falai import FalAITTS


# Retry configuration
MAX_RETRIES = 2  # Total attempts = MAX_RETRIES + 1 (initial attempt)
RETRY_DELAY_MS = 500  # Initial delay in milliseconds
RETRY_BACKOFF_MULTIPLIER = 2  # Exponential backoff multiplier


async def retry_with_backoff(func, max_retries=MAX_RETRIES, initial_delay_ms=RETRY_DELAY_MS, operation_name="operation"):
    """
    Retry a coroutine function with exponential backoff.

    Args:
        func: Async callable to retry
        max_retries: Maximum number of retry attempts (not including initial attempt)
        initial_delay_ms: Initial delay in milliseconds before first retry
        operation_name: Name of operation for logging

    Returns:
        Result of successful function call

    Raises:
        Last exception if all retries exhausted
    """
    last_exception = None
    delay_ms = initial_delay_ms

    for attempt in range(max_retries + 1):  # +1 for initial attempt
        try:
            result = await func()
            if attempt > 0:
                logger.info("retry_succeeded", operation=operation_name, attempt=attempt)
            return result
        except Exception as e:
            last_exception = e

            if attempt < max_retries:
                logger.warn("retry_attempt", operation=operation_name, attempt=attempt + 1,
                           max_retries=max_retries, delay_ms=delay_ms, error=str(e))
                await asyncio.sleep(delay_ms / 1000.0)
                delay_ms *= RETRY_BACKOFF_MULTIPLIER
            else:
                logger.error("retry_exhausted", operation=operation_name, attempts=attempt + 1,
                           error=str(e))

    raise last_exception


class LatencyTracker:
    """Track latency at each pipeline stage."""

    def __init__(self):
        self.timestamps: dict[str, float] = {}
        self.turn_count = 0

    def mark(self, event: str) -> None:
        """Mark a timestamp for an event."""
        self.timestamps[event] = time.time()

    def mark_once(self, event: str) -> None:
        """Mark a timestamp only if it does not already exist."""
        if event not in self.timestamps:
            self.timestamps[event] = time.time()

    def reset(self) -> None:
        """Reset timestamp state for the next turn."""
        self.timestamps = {}

    def log_turn_latency(self, reset: bool = True) -> dict[str, float]:
        """Calculate and log latency breakdown for this turn."""
        self.turn_count += 1

        if not self.timestamps:
            return {}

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

        # Total response time (utterance end -> final audio publish)
        if "utterance_end" in self.timestamps and "audio_publish_complete" in self.timestamps:
            latencies["total_ms"] = (
                self.timestamps["audio_publish_complete"]
                - self.timestamps["utterance_end"]
            ) * 1000

        # Log results
        if latencies:
            print(f"[Latency] Turn {self.turn_count}: {latencies}")

        if reset:
            self.timestamps = {}

        return latencies

    def get_stats(self) -> dict:
        """Get current timestamp stats."""
        return {"turn_count": self.turn_count, "timestamps": self.timestamps.copy()}


POST_SPEAK_COOLDOWN_SEC = 0.2
INITIAL_POST_SPEAK_COOLDOWN_SEC = 0.3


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
        # Shared HTTP client (reused across turns to avoid TCP+TLS overhead)
        self.http_client = httpx.AsyncClient(timeout=30.0)

        self.conv_manager = ConversationManager(
            session_id=session_id,
            max_turns=scenario.max_turns,
            api_url=config.voila_api_url,
            report_to_api=True,
            http_client=self.http_client,
        )
        self.conversation_history: list[dict] = []
        self.latency_tracker = LatencyTracker()
        self.tts_sample_rate: int = TTS_SAMPLE_RATE  # Updated when first TTS chunk arrives

        # Initialize TTS
        self.tts = FalAITTS(
            model=config.fal_tts_model,
            api_key=config.fal_api_key,
            http_client=self.http_client,
        )

    async def generate_response(self, agent_message: str) -> str:
        """Generate a caller response using OpenAI GPT-4o direct."""
        # Add agent message to history
        self.conversation_history.append({"role": "user", "content": agent_message})

        # Build messages array for OpenAI-compatible endpoint
        messages = [
            {"role": "system", "content": self.system_prompt}
        ]
        # Keep only last 6 messages to reduce context size and improve TTFT
        recent_history = self.conversation_history[-6:] if len(self.conversation_history) > 6 else self.conversation_history
        for msg in recent_history:
            messages.append({"role": msg["role"], "content": msg["content"]})

        # Focus reminder — also reminds model it can end the conversation
        messages.append({
            "role": "user",
            "content": f"Son olarak temsilci şunu söyledi: \"{agent_message}\". Arayan olarak yanıtla. Hedefe ulaştıysan veya kapanış yapabileceksen [CONVERSATION_END] ile bitir. Türkçe yanıtla."
        })

        self.latency_tracker.mark("llm_start")
        print(f"[Latency/LLM] Sending request to {self.config.llm_model}...")
        response = await self.http_client.post(
            "https://api.openai.com/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {self.config.openai_api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": self.config.llm_model,
                "messages": messages,
                "max_tokens": 40,
                "temperature": 0.7,
            },
        )
        response.raise_for_status()
        result = response.json()
        self.latency_tracker.mark("llm_complete")

        llm_ms = (self.latency_tracker.timestamps["llm_complete"] - self.latency_tracker.timestamps["llm_start"]) * 1000
        print(f"[Latency/LLM] Response received: {llm_ms:.0f}ms")

        # Parse response: OpenAI format (choices) with fallback to fal format (output)
        if "choices" in result and result["choices"]:
            caller_response = result["choices"][0].get("message", {}).get("content", "")
        else:
            caller_response = result.get("output", "")

        # Check for conversation end marker
        if self.conv_manager.check_end_marker(caller_response):
            print("[CallerAgent] Detected [CONVERSATION_END] marker in response")
            self.conv_manager.ended = True
            self.conv_manager.end_reason = "goal_achieved"

        # Add to history (keep the marker in history for context)
        self.conversation_history.append({"role": "assistant", "content": caller_response})

        return caller_response

    async def stream_llm_response(self, agent_message: str):
        """Stream LLM response token-by-token using SSE from OpenAI direct."""
        # Add agent message to history
        self.conversation_history.append({"role": "user", "content": agent_message})

        # Build messages array for OpenAI-compatible endpoint
        messages = [
            {"role": "system", "content": self.system_prompt +
             "\n\nNot: Gelen mesajlar ses tanıma (STT) çıktısıdır, küçük yazım/telaffuz hataları olabilir. Niyeti anla ve doğru yanıtla."}
        ]
        # Keep only last 6 messages to reduce context size and improve TTFT
        recent_history = self.conversation_history[-6:] if len(self.conversation_history) > 6 else self.conversation_history
        for msg in recent_history:
            messages.append({"role": msg["role"], "content": msg["content"]})

        # Softened focus reminder — no conversation end nudge
        messages.append({
            "role": "user",
            "content": f"Son olarak temsilci şunu söyledi: \"{agent_message}\". Arayan olarak yanıtla. Türkçe yanıtla."
        })

        self.latency_tracker.mark("llm_start")
        first_token_time = None
        token_count = 0
        full_response = ""

        print(f"[Latency/LLM] Starting stream to {self.config.llm_model}...")
        async with self.http_client.stream(
            "POST",
            "https://api.openai.com/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {self.config.openai_api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": self.config.llm_model,
                "messages": messages,
                "max_tokens": 40,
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
                        if first_token_time is None:
                            first_token_time = time.time()
                            self.latency_tracker.mark("llm_first_token")
                            ttft_ms = (first_token_time - self.latency_tracker.timestamps["llm_start"]) * 1000
                            print(f"[Latency/LLM] First token: {ttft_ms:.0f}ms")
                        token_count += 1
                        full_response += token
                        yield token
                except (json.JSONDecodeError, IndexError, KeyError):
                    continue

        self.latency_tracker.mark("llm_complete")
        total_ms = (self.latency_tracker.timestamps["llm_complete"] - self.latency_tracker.timestamps["llm_start"]) * 1000
        print(f"[Latency/LLM] Stream complete: {total_ms:.0f}ms | Tokens: {token_count}")

        # Add full response to history
        self.conversation_history.append({"role": "assistant", "content": full_response})


async def stream_response_and_speak(agent, audio_source, agent_message):
    """Stream LLM response and speak sentences as they complete."""
    queue = asyncio.Queue()
    full_response = ""

    async def llm_producer():
        nonlocal full_response
        sentence_buf = ""
        async for token in agent.stream_llm_response(agent_message):
            full_response += token
            sentence_buf += token
            # Check for sentence boundary (periods, !, ?)
            should_split = re.search(r'[.!?]\s', sentence_buf)
            if should_split:
                # Split at the last sentence boundary found
                match = list(re.finditer(r'[.!?]\s', sentence_buf))
                if match:
                    last = match[-1]
                    sentence = sentence_buf[:last.end()].strip()
                    sentence_buf = sentence_buf[last.end():]
                    if sentence:
                        # Strip [CONVERSATION_END] marker before TTS
                        clean = sentence.replace("[CONVERSATION_END]", "").strip()
                        if clean:
                            await queue.put(clean)
        # Flush remaining
        if sentence_buf.strip():
            clean = sentence_buf.replace("[CONVERSATION_END]", "").strip()
            if clean:
                await queue.put(clean)
        await queue.put(None)  # sentinel

    async def tts_consumer():
        first_sentence = True
        while True:
            sentence = await queue.get()
            if sentence is None:
                break

            if first_sentence:
                # Send immediately for low time-to-first-audio
                first_sentence = False
                print(f"[TTS Batch] First sentence: {sentence[:30]}...")
                await speak(agent, audio_source, sentence)
            else:
                # Batch all available sentences from queue
                batch = sentence
                while not queue.empty():
                    next_item = queue.get_nowait()
                    if next_item is None:
                        if batch.strip():
                            print(f"[TTS Batch] Final batch: {batch[:50]}...")
                            await speak(agent, audio_source, batch)
                        return
                    batch += " " + next_item
                print(f"[TTS Batch] Batched remainder: {batch[:50]}...")
                await speak(agent, audio_source, batch)

    await asyncio.gather(llm_producer(), tts_consumer())
    return full_response


async def report_telemetry(
    session_id: str,
    api_url: str,
    turn_data: dict,
    agent_session_start: float,
    http_client: httpx.AsyncClient | None = None
) -> None:
    """Report per-turn telemetry to Voila for Voila Score calculation."""
    url = f"{api_url}/api/realtime/telemetry"
    try:
        client = http_client or httpx.AsyncClient(timeout=10.0)
        try:
            response = await client.post(
                url,
                json={
                    "sessionId": session_id,
                    "turnTelemetry": turn_data,
                    "agentId": "caller_agent",
                    "agentSessionStart": agent_session_start,
                },
                timeout=10.0,
            )
            if response.status_code != 200:
                logger.error("telemetry_report_failed", session_id=session_id,
                           status_code=response.status_code)
        finally:
            if not http_client:
                await client.aclose()
    except Exception as e:
        logger.error("telemetry_report_error", session_id=session_id, error=str(e))


async def run_caller_agent_in_room(
    session_id: str,
    config: Config,
    scenario: Scenario,
    room: rtc.Room,
    wait_for_ready_signal: bool = True,
) -> None:
    """
    Run the caller agent conversation loop in an already-connected room.

    Uses Silero VAD for speech detection and TurnManager for turn-taking coordination.

    Args:
        session_id: The Voila session ID
        config: Configuration object
        scenario: The scenario to execute
        room: Pre-connected LiveKit room
        wait_for_ready_signal: Whether to wait for responder READY signal (False for worker mode)
    """
    print(f"[CallerAgent] Running in room: {room.name}")

    # Create the caller agent
    agent = CallerAgent(session_id, scenario, config)

    # TTS is pre-warmed at worker start + keepalive thread (Fix 1)

    # Pre-synthesize initial message in background (starts TTS while we set up room)
    cached_initial_audio = []
    async def pre_synthesize():
        if scenario.initial_message:
            print(f"[CallerAgent] Pre-synthesizing initial message...")
            try:
                async for chunk in agent.tts.stream(scenario.initial_message):
                    if chunk and len(chunk) > 44:
                        cached_initial_audio.append(chunk)
                print(f"[CallerAgent] Pre-synthesis done: {len(cached_initial_audio)} chunks")
            except Exception as e:
                print(f"[CallerAgent] Pre-synthesis failed: {e}")

    pre_synth_task = asyncio.create_task(pre_synthesize())

    # State for conversation loop
    agent_audio_track: rtc.RemoteAudioTrack | None = None

    # Track if responder is ready (signaled via data channel)
    responder_ready = asyncio.Event()

    # Shutdown event — set by SIGTERM or SHUTDOWN data message
    shutdown_event = asyncio.Event()

    # Event handlers
    @room.on("track_subscribed")
    def on_track_subscribed(
        track: rtc.Track,
        publication: rtc.RemoteTrackPublication,
        participant: rtc.RemoteParticipant,
    ):
        nonlocal agent_audio_track
        print(f"[CallerAgent] Subscribed to track from {participant.identity}: {track.kind}")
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
        if track == agent_audio_track:
            agent_audio_track = None

    # Turn signaling: track when responder is speaking to avoid overlap
    other_speaking = asyncio.Event()  # Set when responder is NOT speaking (i.e., our turn)
    other_speaking.set()  # Initially, responder is not speaking

    # Message deduplication: track processed message IDs
    processed_messages = set()

    @room.on("data_received")
    def on_data_received(data: rtc.DataPacket):
        nonlocal responder_ready
        try:
            message = data.data.decode("utf-8") if isinstance(data.data, bytes) else str(data.data)

            # Handle messages with IDs (format: "MESSAGE_TYPE:message_id")
            if ":" in message:
                msg_type, msg_id = message.split(":", 1)
                if msg_id in processed_messages:
                    print(f"[CallerAgent] Ignoring duplicate message: {msg_type}:{msg_id[:8]}...")
                    return
                processed_messages.add(msg_id)
                message = msg_type  # Use just the type for the rest of the logic

            if "RESPONDER_READY" in message:
                print("[CallerAgent] Responder signaled READY!")
                responder_ready.set()
            if "RESPONDER_SPEAKING" in message:
                other_speaking.clear()  # Responder is talking, don't process VAD
            if "RESPONDER_TURN_DONE" in message:
                other_speaking.set()  # Responder finished, we can process VAD
            if "SHUTDOWN" in message:
                print("[CallerAgent] Received SHUTDOWN signal, shutting down...")
                shutdown_event.set()
        except Exception as e:
            print(f"[CallerAgent] Error handling data: {e}")

    # Check for existing tracks (may already be subscribed in worker mode)
    for participant in room.remote_participants.values():
        for pub in participant.track_publications.values():
            if pub.track and pub.track.kind == rtc.TrackKind.KIND_AUDIO:
                agent_audio_track = pub.track
                print(f"[CallerAgent] Found existing audio track from {participant.identity}")

    # Set up audio source for publishing our speech
    audio_source = rtc.AudioSource(sample_rate=LIVEKIT_SAMPLE_RATE, num_channels=1)
    track = rtc.LocalAudioTrack.create_audio_track("caller-audio", audio_source)
    options = rtc.TrackPublishOptions(source=rtc.TrackSource.SOURCE_MICROPHONE)
    await room.local_participant.publish_track(track, options)
    print("[CallerAgent] Published audio track")

    # Wait for responder's audio track
    wait_time = 0
    max_wait = 30

    while agent_audio_track is None and wait_time < max_wait:
        await asyncio.sleep(0.5)
        wait_time += 0.5
        if int(wait_time) % 5 == 0 and wait_time == int(wait_time):
            print(f"[CallerAgent] Waiting for responder... ({int(wait_time)}s)")

    if agent_audio_track is None:
        print(f"[CallerAgent] ERROR: Responder did not publish audio within {max_wait}s")
        return

    print("[CallerAgent] Responder audio track found!")

    # Wait for READY signal if requested
    if wait_for_ready_signal:
        try:
            await asyncio.wait_for(responder_ready.wait(), timeout=10.0)
            print("[CallerAgent] Received READY signal!")
        except asyncio.TimeoutError:
            print("[CallerAgent] WARNING: Timed out waiting for READY signal, proceeding...")

    print("[CallerAgent] Starting conversation...")

    # Event to mute VAD while speaking (prevents overlap from TTS gaps)
    listening_enabled = asyncio.Event()
    listening_enabled.set()

    # Play pre-synthesized initial message (or synthesize now if not ready)
    if scenario.initial_message:
        listening_enabled.clear()  # Mute VAD while speaking initial message
        try:
            await room.local_participant.publish_data(b"CALLER_SPEAKING")
        except Exception:
            pass
        print(f"[CallerAgent] Speaking: {scenario.initial_message}")
        # Wait for pre-synthesis to complete
        await pre_synth_task
        if cached_initial_audio:
            print(f"[CallerAgent] Playing {len(cached_initial_audio)} pre-cached TTS chunks")
            agent.latency_tracker.mark("tts_start")
            agent.latency_tracker.mark("tts_first_chunk")
            agent.latency_tracker.mark("audio_publish_start")
            total_samples = 0
            for chunk in cached_initial_audio:
                try:
                    samples = await process_wav_chunk(chunk, audio_source, agent)
                    total_samples += samples
                except Exception as e:
                    print(f"[CallerAgent] Cached TTS publish error: {e}")
            agent.latency_tracker.mark("tts_complete")
            agent.latency_tracker.mark("audio_publish_complete")
            agent.tts_sample_rate = agent.tts.last_sample_rate
            print(f"[CallerAgent] Published {total_samples} samples from pre-cache")
        else:
            await speak(agent, audio_source, scenario.initial_message)
        try:
            await room.local_participant.publish_data(b"CALLER_TURN_DONE")
        except Exception:
            pass
        await agent.conv_manager.report_turn("caller", scenario.initial_message)
        await asyncio.sleep(INITIAL_POST_SPEAK_COOLDOWN_SEC)  # Cooldown after initial message
        listening_enabled.set()
        agent.latency_tracker.reset()

    # Set up audio stream
    audio_stream = rtc.AudioStream(agent_audio_track)

    # Initialize Silero VAD
    print("[CallerAgent] Loading Silero VAD...")
    vad = silero.VAD.load(
        min_silence_duration=SILERO_MIN_SILENCE_DURATION,
        min_speech_duration=SILERO_MIN_SPEECH_DURATION,
        prefix_padding_duration=SILERO_PREFIX_PADDING_DURATION,
        activation_threshold=SILERO_ACTIVATION_THRESHOLD,
    )
    vad_stream = vad.stream()
    print("[CallerAgent] Silero VAD loaded")

    # Initialize turn manager
    turn_manager = TurnManager(role="caller", post_silence_wait_ms=100)

    # Handle SIGTERM gracefully
    def on_sigterm():
        print("[CallerAgent] Received SIGTERM, shutting down gracefully...")
        shutdown_event.set()

    try:
        asyncio.get_running_loop().add_signal_handler(signal.SIGTERM, on_sigterm)
    except (NotImplementedError, RuntimeError):
        # Signal handlers not supported on Windows or in some event loops
        pass

    # Background task: feed audio frames from LiveKit to VAD
    async def feed_vad():
        try:
            async for frame_event in audio_stream:
                if shutdown_event.is_set():
                    break
                # Only feed VAD when not speaking (prevents overlap from TTS gaps)
                if listening_enabled.is_set():
                    vad_stream.push_frame(frame_event.frame)
        except Exception as e:
            print(f"[CallerAgent] Audio stream ended: {e}")
        finally:
            vad_stream.end_input()

    feed_task = asyncio.create_task(feed_vad())

    print("[CallerAgent] Listening for agent's response...")

    # Telemetry tracking
    session_start = time.time()
    turn_index = 0
    prev_turn_end_ms = 0.0
    vad_start_ts = 0.0

    # Report initial message as first caller turn if it was spoken
    if scenario.initial_message:
        initial_end_ms = (time.time() - session_start) * 1000
        await report_telemetry(session_id, config.voila_api_url, {
            "turnIndex": turn_index,
            "speaker": "caller",
            "reportedBy": "caller",
            "vadStartMs": 0, "vadEndMs": 0,
            "sttStartMs": 0, "sttEndMs": 0,
            "llmStartMs": 0, "llmFirstTokenMs": 0, "llmEndMs": 0,
            "ttsStartMs": 0, "ttsFirstChunkMs": 0, "ttsEndMs": round(initial_end_ms),
            "playbackStartMs": 0, "playbackEndMs": round(initial_end_ms),
            "speechDurationMs": round(initial_end_ms),
            "sttLatencyMs": 0, "llmLatencyMs": 0, "llmTtftMs": 0, "ttsLatencyMs": 0,
            "totalResponseMs": 0,
            "transcript": scenario.initial_message,
            "transcriptConfidence": 1.0,
            "responseText": scenario.initial_message,
            "responseTokens": 0,
            "overlapWithPrevMs": 0, "gapFromPrevMs": 0, "wasInterruption": False,
        }, session_start, http_client=agent.http_client)
        turn_index += 1
        prev_turn_end_ms = initial_end_ms

    # Conversation loop - process VAD events instead of raw frames
    try:
        async for vad_event in vad_stream:
            if shutdown_event.is_set():
                print("[CallerAgent] Shutdown requested, ending conversation")
                break

            if vad_event.type == VADEventType.START_OF_SPEECH:
                print(f"[CallerAgent] VAD: Speech started (prob={vad_event.probability:.2f})")
                vad_start_ts = time.time()
                agent.latency_tracker.mark("utterance_detected")
                turn_manager.on_other_speech_start()

            elif vad_event.type == VADEventType.END_OF_SPEECH:
                speech_duration = vad_event.speech_duration
                vad_end_ts = time.time()
                agent.latency_tracker.mark("utterance_end")
                vad_duration_ms = (vad_end_ts - vad_start_ts) * 1000 if vad_start_ts > 0 else 0
                print(f"[CallerAgent] VAD: Speech ended ({speech_duration:.1f}s, processing: {vad_duration_ms:.0f}ms)")
                turn_manager.on_other_speech_end()

                # Wait for responder to finish speaking (prevents overlap)
                if not other_speaking.is_set():
                    print("[CallerAgent] Responder still speaking, waiting for TURN_DONE...")
                    try:
                        await asyncio.wait_for(other_speaking.wait(), timeout=15.0)
                    except asyncio.TimeoutError:
                        print("[CallerAgent] Timeout waiting for responder, skipping VAD event")
                        continue  # Skip instead of processing — prevents ghost turns
                    # Grace period after TURN_DONE — let any queued TTS audio flush
                    await asyncio.sleep(0.1)
                    # Re-check: if responder started speaking again during grace period, skip
                    if not other_speaking.is_set():
                        print("[CallerAgent] Responder started speaking again during grace period, skipping")
                        continue

                # Skip stale VAD events (detected >3s ago, likely from mid-turn pause)
                vad_age_ms = (time.time() - vad_end_ts) * 1000
                if vad_age_ms > 3000:
                    print(f"[CallerAgent] Skipping stale VAD event ({vad_age_ms:.0f}ms old)")
                    continue

                # Wait for post-silence period before responding
                if not await turn_manager.wait_for_turn():
                    continue

                # Extract audio from VAD event (frames[0] is the pre-concatenated composite frame)
                speech_frame = vad_event.frames[0] if vad_event.frames else None
                if not speech_frame:
                    continue
                audio_data = bytes(speech_frame.data)
                speech_sample_rate = speech_frame.sample_rate

                # Initialize error tracking for this turn
                stt_error = None
                llm_error = None
                tts_error = None

                stt_start_ts = time.time()
                agent.latency_tracker.mark("stt_start")
                logger.info("stt_starting", session_id=session_id, turn_index=turn_index)
                # Build context from recent conversation for better STT accuracy
                if agent.conversation_history:
                    stt_context = " ".join(
                        t["content"] for t in agent.conversation_history[-3:]
                    )
                else:
                    # First STT call — use scenario context for proper noun recognition
                    stt_context = f"{scenario.initial_message} {scenario.goal}"

                # Wrap STT call with retry logic
                agent_text = ""
                stt_retry_count = 0
                stt_retry_succeeded = False
                try:
                    async def stt_call():
                        return await transcribe_audio(
                            audio_data, speech_sample_rate, config,
                            http_client=agent.http_client, context=stt_context,
                        )

                    agent_text = await retry_with_backoff(
                        stt_call,
                        max_retries=MAX_RETRIES,
                        operation_name=f"stt_turn_{turn_index}"
                    )

                    stt_end_ts = time.time()
                    agent.latency_tracker.mark("stt_complete")
                    stt_total_ms = (stt_end_ts - stt_start_ts) * 1000
                    logger.info("stt_complete", session_id=session_id, turn_index=turn_index,
                               latency_ms=round(stt_total_ms), text_length=len(agent_text) if agent_text else 0)

                except Exception as e:
                    stt_end_ts = time.time()
                    stt_total_ms = (stt_end_ts - stt_start_ts) * 1000
                    logger.error("stt_failed_all_retries", session_id=session_id, turn_index=turn_index,
                                error=str(e), latency_ms=round(stt_total_ms))
                    stt_error = {
                        "message": str(e),
                        "code": getattr(e, "status_code", None),
                        "timestamp": round(time.time() * 1000)
                    }
                    stt_retry_count = MAX_RETRIES + 1
                    agent_text = ""  # Continue with empty transcript


                if agent_text:
                    agent_text = await correct_stt_with_llm(
                        agent_text,
                        stt_context,
                        config,
                        http_client=agent.http_client,
                    )
                    logger.info("agent_speech_recognized", session_id=session_id,
                               turn_index=turn_index, text=agent_text[:100])

                    # Generate and speak response (streaming LLM + sentence-level TTS)
                    listening_enabled.clear()  # Mute VAD while speaking
                    logger.info("response_pipeline_starting", session_id=session_id, turn_index=turn_index)
                    try:
                        await room.local_participant.publish_data(b"CALLER_SPEAKING")
                    except Exception:
                        pass

                    # Wrap LLM/TTS with retry logic
                    llm_start_ts = time.time()
                    response = ""
                    llm_retry_count = 0
                    llm_retry_succeeded = False
                    try:
                        async def llm_tts_call():
                            return await stream_response_and_speak(agent, audio_source, agent_text)

                        response = await retry_with_backoff(
                            llm_tts_call,
                            max_retries=MAX_RETRIES,
                            operation_name=f"llm_tts_turn_{turn_index}"
                        )

                        tts_end_ts = time.time()
                        llm_start_ts = agent.latency_tracker.timestamps.get("llm_start", llm_start_ts)
                        llm_end_ts = agent.latency_tracker.timestamps.get("llm_complete", tts_end_ts)
                        tts_end_ts = agent.latency_tracker.timestamps.get("tts_complete", tts_end_ts)
                        total_response_ms = (tts_end_ts - llm_start_ts) * 1000
                        logger.info("response_complete", session_id=session_id, turn_index=turn_index,
                                   total_latency_ms=round(total_response_ms), response_length=len(response))
                        logger.info("caller_responding", session_id=session_id, turn_index=turn_index, text=response[:100])

                    except Exception as e:
                        tts_end_ts = time.time()
                        total_response_ms = (tts_end_ts - llm_start_ts) * 1000
                        logger.error("llm_tts_failed_all_retries", session_id=session_id, turn_index=turn_index,
                                    error=str(e), latency_ms=round(total_response_ms))
                        # Determine if it's LLM or TTS error based on exception message
                        error_str = str(e).lower()
                        if "llm" in error_str or "openrouter" in error_str or "groq" in error_str or "model" in error_str:
                            llm_error = {
                                "message": str(e),
                                "code": getattr(e, "status_code", None),
                                "timestamp": round(time.time() * 1000)
                            }
                        else:
                            tts_error = {
                                "message": str(e),
                                "code": getattr(e, "status_code", None),
                                "timestamp": round(time.time() * 1000)
                            }
                        llm_retry_count = MAX_RETRIES + 1
                        response = ""  # Empty response on failure
                    turn_manager.on_self_speech_end()
                    try:
                        await room.local_participant.publish_data(b"CALLER_TURN_DONE")
                    except Exception:
                        pass
                    await asyncio.sleep(POST_SPEAK_COOLDOWN_SEC)  # Buffer for audio pipeline flush
                    listening_enabled.set()  # Re-enable VAD

                    # Report turn to API - pass original response so ConversationManager
                    # can detect [CONVERSATION_END] marker and send isEndMarker: true
                    await agent.conv_manager.report_turn("caller", response)

                    # Check for conversation end marker in streamed response
                    if agent.conv_manager.check_end_marker(response):
                        print("[CallerAgent] Detected [CONVERSATION_END] marker in response")
                        agent.conv_manager.ended = True
                        agent.conv_manager.end_reason = "goal_achieved"

                    # If conversation ended, notify the responder via data channel
                    if agent.conv_manager.ended:
                        try:
                            await room.local_participant.publish_data(b"CALLER_END")
                            print("[CallerAgent] Sent CALLER_END signal to responder")
                        except Exception as e:
                            print(f"[CallerAgent] Warning: Could not send CALLER_END: {e}")

                    # Report caller turn telemetry (self-reported, accurate timing)
                    tts_start_ts = agent.latency_tracker.timestamps.get("tts_start", llm_start_ts)
                    vad_start_ms = (vad_start_ts - session_start) * 1000
                    vad_end_ms = (vad_end_ts - session_start) * 1000
                    stt_start_ms = (stt_start_ts - session_start) * 1000
                    stt_end_ms = (stt_end_ts - session_start) * 1000
                    llm_start_ms = (llm_start_ts - session_start) * 1000
                    llm_first_token_ts = agent.latency_tracker.timestamps.get("llm_first_token", llm_start_ts)
                    llm_first_token_ms = (llm_first_token_ts - session_start) * 1000
                    llm_end_ms = (llm_end_ts - session_start) * 1000
                    tts_start_ms = (tts_start_ts - session_start) * 1000
                    tts_first_chunk_ts = agent.latency_tracker.timestamps.get("tts_first_chunk", tts_start_ts)
                    tts_first_chunk_ms = (tts_first_chunk_ts - session_start) * 1000
                    tts_end_ms = (tts_end_ts - session_start) * 1000
                    gap_ms = max(0, vad_start_ms - prev_turn_end_ms) if prev_turn_end_ms > 0 else 0
                    total_response_ms = max(0.0, tts_first_chunk_ms - vad_end_ms)

                    # Build telemetry dict
                    telemetry_dict = {
                        "turnIndex": turn_index,
                        "speaker": "caller",
                        "reportedBy": "caller",
                        "vadStartMs": round(vad_start_ms),
                        "vadEndMs": round(vad_end_ms),
                        "sttStartMs": round(stt_start_ms),
                        "sttEndMs": round(stt_end_ms),
                        "llmStartMs": round(llm_start_ms),
                        "llmFirstTokenMs": round(llm_first_token_ms),
                        "llmEndMs": round(llm_end_ms),
                        "ttsStartMs": round(tts_start_ms),
                        "ttsFirstChunkMs": round(tts_first_chunk_ms),
                        "ttsEndMs": round(tts_end_ms),
                        "playbackStartMs": round(tts_first_chunk_ms),
                        "playbackEndMs": round(tts_end_ms),
                        "speechDurationMs": round((tts_end_ts - tts_start_ts) * 1000),
                        "sttLatencyMs": round((stt_end_ts - stt_start_ts) * 1000),
                        "llmLatencyMs": round((llm_end_ts - llm_start_ts) * 1000),
                        "llmTtftMs": round((llm_first_token_ts - llm_start_ts) * 1000),
                        "ttsLatencyMs": round((tts_end_ts - tts_start_ts) * 1000),
                        "totalResponseMs": round(total_response_ms),
                        "transcript": response,
                        "transcriptConfidence": 1.0,
                        "responseText": response,
                        "responseTokens": 0,
                        "overlapWithPrevMs": 0,
                        "gapFromPrevMs": round(gap_ms),
                        "wasInterruption": False,
                    }

                    # Add errors to telemetry if any occurred
                    if stt_error or llm_error or tts_error:
                        telemetry_dict["errors"] = {}
                        if stt_error:
                            telemetry_dict["errors"]["stt"] = stt_error
                        if llm_error:
                            telemetry_dict["errors"]["llm"] = llm_error
                        if tts_error:
                            telemetry_dict["errors"]["tts"] = tts_error

                    # Add retry information if retries occurred
                    total_retries = stt_retry_count + llm_retry_count
                    if total_retries > 0:
                        telemetry_dict["retryCount"] = total_retries
                        # Success if we have response despite retries (partial recovery)
                        telemetry_dict["retrySucceeded"] = bool(agent_text) or bool(response)

                    await report_telemetry(
                        session_id,
                        config.voila_api_url,
                        telemetry_dict,
                        session_start,
                        http_client=agent.http_client
                    )
                    turn_index += 1
                    prev_turn_end_ms = tts_end_ms
                    agent.latency_tracker.log_turn_latency(reset=True)

                    # Check if we should end after this turn
                    if agent.conv_manager.ended or agent.conv_manager.should_end:
                        print(f"[CallerAgent] Ending after turn: ended={agent.conv_manager.ended}, should_end={agent.conv_manager.should_end}")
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
        print(f"[CallerAgent] Turn metrics: {turn_manager.get_metrics()}")

        # Close shared HTTP client
        await agent.http_client.aclose()

    print(f"[CallerAgent] Conversation ended: {agent.conv_manager.end_reason}")


async def run_caller_agent(session_id: str, config: Config) -> None:
    """
    Main function to run the caller agent (legacy local mode).

    Args:
        session_id: The Voila session ID
        config: Configuration object
    """
    print(f"[CallerAgent] Starting for session: {session_id}")

    # Fetch scenario from Voila
    print("[CallerAgent] Fetching scenario...")
    scenario = await fetch_scenario(session_id, config.voila_api_url)
    print(f"[CallerAgent] Scenario loaded - Goal: {scenario.goal}")

    # Connect to LiveKit room
    print(f"[CallerAgent] Connecting to room: {scenario.room_name}")
    room = rtc.Room()

    # Event handlers for debugging
    @room.on("participant_connected")
    def on_participant_connected(participant: rtc.RemoteParticipant):
        print(f"[CallerAgent] Participant joined: {participant.identity}")

    @room.on("participant_disconnected")
    def on_participant_disconnected(participant: rtc.RemoteParticipant):
        print(f"[CallerAgent] Participant left: {participant.identity}")

    await room.connect(
        config.livekit_url,
        scenario.caller_token,
        options=rtc.RoomOptions(auto_subscribe=True),
    )
    print("[CallerAgent] Connected to room")

    try:
        await run_caller_agent_in_room(session_id, config, scenario, room, wait_for_ready_signal=True)
    finally:
        await room.disconnect()
        print("[CallerAgent] Disconnected from room")


async def transcribe_audio(
    audio_data: bytes,
    sample_rate: int,
    config: Config,
    http_client: httpx.AsyncClient | None = None,
    context: str = "",
) -> str:
    """
    Transcribe audio data using Freya STT (fal.ai).

    Args:
        audio_data: Raw PCM audio bytes
        sample_rate: Sample rate of the audio data
        config: Configuration with API keys
        http_client: Optional shared HTTP client
        context: Previous conversation text for Whisper prompt context

    Returns:
        Transcribed text
    """
    if not audio_data:
        return ""

    try:
        prep_start = time.time()
        # Downsample to 16kHz before upload — Whisper expects 16kHz natively.
        # Reduces upload payload 3x (48kHz→16kHz) saving ~200ms on network.
        samples = np.frombuffer(audio_data, dtype=np.int16)
        if sample_rate != 16000:
            target_len = int(len(samples) * 16000 / sample_rate)
            x_old = np.arange(len(samples))
            x_new = np.linspace(0, len(samples) - 1, target_len)
            samples = np.clip(np.interp(x_new, x_old, samples.astype(np.float64)), -32768, 32767).astype(np.int16)
            sample_rate = 16000

        wav_buffer = io.BytesIO()
        with wave.open(wav_buffer, "wb") as wav_file:
            wav_file.setnchannels(1)
            wav_file.setsampwidth(2)  # 16-bit
            wav_file.setframerate(sample_rate)
            wav_file.writeframes(samples.tobytes())

        wav_data = wav_buffer.getvalue()
        prep_ms = (time.time() - prep_start) * 1000
        print(f"[Latency/STT] Audio prep: {prep_ms:.0f}ms | Size: {len(wav_data)} bytes")

        # Build STT request params
        stt_params = {
            "model": "whisper-trt",
            "language": "tr",
            "response_format": "json",
        }
        if context:
            stt_params["prompt"] = context

        # Send to Freya STT
        network_start = time.time()
        print(f"[Latency/STT] Sending request to Freya STT...")
        client = http_client or httpx.AsyncClient(timeout=30.0)
        try:
            response = await client.post(
                "https://fal.run/freya-mypsdi253hbk/freya-stt/audio/transcriptions",
                headers={
                    "Authorization": f"Key {config.fal_api_key}",
                },
                files={"file": ("audio.wav", wav_data, "audio/wav")},
                data=stt_params,
                timeout=30.0,
            )
            network_ms = (time.time() - network_start) * 1000
            print(f"[Latency/STT] Network request: {network_ms:.0f}ms")

            response.raise_for_status()
            result = response.json()
        finally:
            if not http_client:
                await client.aclose()

        transcript = result.get("text", "")
        return transcript.strip()

    except Exception as e:
        print(f"[CallerAgent] Transcription error: {e}")
        return ""


async def correct_stt_with_llm(
    raw_text: str,
    context: str,
    config: Config,
    http_client: httpx.AsyncClient | None = None,
) -> str:
    """
    Use LLM to fix garbled Turkish STT output.

    TTS-generated speech is harder for STT to transcribe than real human speech.
    This compensates for STT artifacts in the test infrastructure.

    Conditional correction: Only runs when STT output appears garbled.
    """
    if not raw_text or len(raw_text) < 5:
        return raw_text

    # Skip correction for very short text (usually clean)
    if len(raw_text) < 15:
        print(f"[CallerAgent] STT correction skipped: text too short ({len(raw_text)} chars)")
        return raw_text

    # Skip if text already looks clean (proper punctuation, capitalization)
    has_punctuation = any(c in raw_text for c in '.!?,;:')
    starts_with_capital = raw_text and raw_text[0].isupper()
    if has_punctuation and starts_with_capital:
        print(f"[CallerAgent] STT correction skipped: text looks clean")
        return raw_text

    # Few-shot prompt: shows the model EXACTLY what format to follow
    # This works much better with small models than instruction-only prompts
    messages = [
        {"role": "system", "content": "Türkçe STT düzeltici. Sadece düzeltilmiş metni yaz."},
        {"role": "user", "content": "Merbaba bu hafta sonu bodrimda"},
        {"role": "assistant", "content": "Merhaba bu hafta sonu Bodrum'da"},
        {"role": "user", "content": "konardırmak istiyorsunuz"},
        {"role": "assistant", "content": "konaklamak istiyorsunuz"},
        {"role": "user", "content": "size yardımcı olmadan memnun ediyorum"},
        {"role": "assistant", "content": "size yardımcı olmaktan memnuniyet duyuyorum"},
    ]
    if context and context.strip():
        messages.append({
            "role": "user",
            "content": f"Bağlam (anlamı korumak için): {context.strip()[:280]}",
        })
    messages.append({"role": "user", "content": raw_text})

    # Dynamic max_tokens: proportional to input, capped
    max_tok = min(max(len(raw_text) * 2, 30), 100)

    def _validate_correction(corrected: str) -> str | None:
        """Return corrected text only if it's reasonable length."""
        if not corrected or len(corrected) < 3:
            return None
        # Reject if output is more than 3x the input length
        if len(corrected) > len(raw_text) * 3 + 20:
            print(f"[CallerAgent] STT correction too long ({len(corrected)} vs {len(raw_text)}), discarding")
            return None
        # Strip common prefixes the model might add
        for prefix in ["Düzeltilmiş metin:", "Düzeltme:", "Düzelt:", "STT:"]:
            if corrected.startswith(prefix):
                corrected = corrected[len(prefix):].strip()
        if "\n" in corrected:
            return None
        if re.search(r"(^|\s)([*#-]|[0-9]+\.)\s", corrected):
            return None
        if len(raw_text) >= 25:
            similarity = SequenceMatcher(None, raw_text.lower(), corrected.lower()).ratio()
            if similarity < 0.30:
                print(f"[CallerAgent] STT correction similarity too low ({similarity:.2f}), discarding")
                return None
        return corrected

    # Provider chain: Gemini (fastest for Turkish) → GPT-4o-mini fallback
    providers = []
    if config.google_api_key:
        providers.append(("Gemini", "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                          config.google_api_key, config.stt_correction_model))
    if config.openai_api_key:
        providers.append(("OpenAI", "https://api.openai.com/v1/chat/completions",
                          config.openai_api_key, "gpt-4o-mini"))
    if config.groq_api_key:
        providers.append(("Groq", "https://api.groq.com/openai/v1/chat/completions",
                          config.groq_api_key, "llama-3.3-70b-versatile"))

    client = http_client or httpx.AsyncClient(timeout=10.0)
    try:
        for provider_name, url, api_key, model in providers:
            try:
                response = await client.post(
                    url,
                    headers={
                        "Authorization": f"Bearer {api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": model,
                        "messages": messages,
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
                            print(f"[CallerAgent] STT corrected ({provider_name}): '{raw_text}' → '{validated}'")
                        return validated
            except Exception as e:
                print(f"[CallerAgent] {provider_name} STT correction failed: {e}")
                continue
    finally:
        if not http_client:
            await client.aclose()

    return raw_text


async def process_wav_chunk(wav_data: bytes, audio_source: rtc.AudioSource, agent: CallerAgent, target_rate: int = LIVEKIT_SAMPLE_RATE) -> int:
    """
    Process raw PCM audio and publish to LiveKit.

    Args:
        wav_data: Audio bytes (raw mono int16 PCM, or WAV as fallback)
        audio_source: LiveKit audio source
        agent: CallerAgent instance (for tracking sample rate)
        target_rate: Target sample rate (48kHz to match LiveKit default)

    Returns:
        Number of samples published
    """
    # Detect format: WAV (RIFF header) vs raw PCM
    if wav_data[:4] == b"RIFF":
        with wave.open(io.BytesIO(wav_data), "rb") as wav_file:
            sample_rate = wav_file.getframerate()
            num_channels = wav_file.getnchannels()
            sample_width = wav_file.getsampwidth()
            pcm_data = wav_file.readframes(wav_file.getnframes())
        print(f"[Audio/Debug] WAV chunk: rate={sample_rate}, ch={num_channels}, width={sample_width}, pcm_bytes={len(pcm_data)}")
        samples = np.frombuffer(pcm_data, dtype=np.int16)
        if num_channels == 2:
            samples = samples.reshape(-1, 2).mean(axis=1).astype(np.int16)
    else:
        samples = np.frombuffer(wav_data, dtype=np.int16)
        sample_rate = agent.tts_sample_rate
        print(f"[Audio/Debug] PCM chunk: {len(wav_data)} bytes, {len(samples)} samples, assumed_rate={sample_rate}")

    # Resample with proper anti-aliasing filter (polyphase FIR)
    if sample_rate != target_rate:
        ratio_gcd = gcd(target_rate, sample_rate)
        up = target_rate // ratio_gcd
        down = sample_rate // ratio_gcd
        samples = resample_poly(samples, up, down).astype(np.int16)

    # Push audio in chunks (20ms frames = 960 samples at 48kHz)
    frame_size = int(target_rate * 0.02)
    for i in range(0, len(samples), frame_size):
        chunk = samples[i : i + frame_size]
        if len(chunk) < frame_size:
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
        print(f"[Latency/TTS] Starting synthesis for: {text[:50]}...")
        agent.latency_tracker.mark_once("tts_start")
        total_samples = 0
        first_chunk = True

        async for audio_chunk in agent.tts.stream(text):
            if first_chunk:
                agent.latency_tracker.mark_once("tts_first_chunk")
                agent.latency_tracker.mark_once("audio_publish_start")
                ttfc_ms = (agent.latency_tracker.timestamps["tts_first_chunk"] - agent.latency_tracker.timestamps["tts_start"]) * 1000
                print(f"[Latency/TTS] First chunk: {ttfc_ms:.0f}ms")
                first_chunk = False

            # Process and publish this chunk immediately
            if audio_chunk and len(audio_chunk) > 44:  # Has content beyond WAV header
                try:
                    samples = await process_wav_chunk(audio_chunk, audio_source, agent)
                    total_samples += samples
                except Exception as e:
                    print(f"[CallerAgent] TTS/publish error: {e}")
                    pass

        agent.latency_tracker.mark("tts_complete")
        agent.latency_tracker.mark("audio_publish_complete")

        # Update sample rate from TTS API response
        agent.tts_sample_rate = agent.tts.last_sample_rate

        tts_total_ms = (agent.latency_tracker.timestamps["tts_complete"] - agent.latency_tracker.timestamps["tts_start"]) * 1000
        print(f"[Latency/TTS] Complete: {tts_total_ms:.0f}ms | Samples: {total_samples}")

    except Exception as e:
        print(f"[CallerAgent] TTS/publish error: {e}")


async def entrypoint(ctx: JobContext):
    """
    LiveKit Agents SDK entrypoint — called when dispatched to a room.

    The room is NOT connected yet — we must call ctx.connect() first.
    """
    print(f"[CallerAgent] Worker entrypoint called for room: {ctx.room.name}")

    # Quick TTS warmup check (fast if already warm from keepalive, ~6s if cold)
    try:
        config = Config.from_env()
        tts = FalAITTS(model=config.fal_tts_model, api_key=config.fal_api_key)
        async for _ in tts.stream("Merhaba"):
            break
        print("[CallerAgent] TTS warm check OK")
    except Exception as e:
        print(f"[CallerAgent] TTS warm check failed: {e}")

    # Connect to the room (required before accessing local_participant)
    await ctx.connect(auto_subscribe=AutoSubscribe.SUBSCRIBE_ALL)
    print(f"[CallerAgent] Connected to room: {ctx.room.name}")

    # Extract session_id from room name (format: voila-test-{session_id})
    session_id = ctx.room.name.replace("voila-test-", "")
    print(f"[CallerAgent] Session ID: {session_id}")

    config = Config.from_env()
    config.validate()

    # Fetch scenario from Voila API
    print("[CallerAgent] Fetching scenario...")
    scenario = await fetch_scenario(session_id, config.voila_api_url)
    print(f"[CallerAgent] Scenario loaded - Goal: {scenario.goal}")

    # Run conversation in the connected room
    # Keep readiness gate enabled to avoid first-turn races in worker mode.
    await run_caller_agent_in_room(
        session_id,
        config,
        scenario,
        ctx.room,
        wait_for_ready_signal=True,
    )


async def _prewarm_endpoints():
    """Warm up fal.ai STT + TTS endpoints before worker starts accepting jobs."""
    config = Config.from_env()

    # Warm TTS
    try:
        tts = FalAITTS(model=config.fal_tts_model, api_key=config.fal_api_key)
        async for _ in tts.stream("Merhaba"):
            break  # Just need first chunk to spin up GPU
        print("[Prewarm] TTS endpoint warm")
    except Exception as e:
        print(f"[Prewarm] TTS warmup failed: {e}")

    # Warm STT
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            wav_buf = io.BytesIO()
            with wave.open(wav_buf, "wb") as wf:
                wf.setnchannels(1)
                wf.setsampwidth(2)
                wf.setframerate(16000)
                wf.writeframes(b"\x00" * 3200)  # 100ms silence
            await client.post(
                "https://fal.run/freya-mypsdi253hbk/freya-stt/audio/transcriptions",
                headers={"Authorization": f"Key {config.fal_api_key}"},
                files={"file": ("warmup.wav", wav_buf.getvalue(), "audio/wav")},
                data={"model": "whisper-trt", "language": "tr", "response_format": "json"},
                timeout=30.0,
            )
            print("[Prewarm] STT endpoint warm")
    except Exception as e:
        print(f"[Prewarm] STT warmup failed: {e}")


def _start_keepalive_thread():
    """Background daemon thread that pings fal.ai endpoints every 3 min to prevent cold starts."""
    import threading

    def _keepalive_loop():
        async def _ping():
            config = Config.from_env()
            while True:
                await asyncio.sleep(180)  # Every 3 minutes
                try:
                    tts = FalAITTS(model=config.fal_tts_model, api_key=config.fal_api_key)
                    async for _ in tts.stream("test"):
                        break
                    print("[Keepalive] TTS ping OK")
                except Exception:
                    pass
                try:
                    async with httpx.AsyncClient(timeout=15.0) as client:
                        wav_buf = io.BytesIO()
                        with wave.open(wav_buf, "wb") as wf:
                            wf.setnchannels(1)
                            wf.setsampwidth(2)
                            wf.setframerate(16000)
                            wf.writeframes(b"\x00" * 3200)
                        await client.post(
                            "https://fal.run/freya-mypsdi253hbk/freya-stt/audio/transcriptions",
                            headers={"Authorization": f"Key {config.fal_api_key}"},
                            files={"file": ("ping.wav", wav_buf.getvalue(), "audio/wav")},
                            data={"model": "whisper-trt", "language": "tr", "response_format": "json"},
                        )
                        print("[Keepalive] STT ping OK")
                except Exception:
                    pass
        asyncio.run(_ping())

    t = threading.Thread(target=_keepalive_loop, daemon=True)
    t.start()
    print("[Keepalive] Background keepalive thread started")


def main():
    """Main entry point — dual mode: local (with --session-id) or worker (with start/dev)."""
    load_dotenv(".env.local")
    load_dotenv(".env")

    # Check if running in worker mode (livekit-agents CLI commands)
    if len(sys.argv) > 1 and sys.argv[1] in ("start", "dev", "download-files"):
        # Worker mode: let livekit-agents CLI handle everything
        print("[CallerAgent] Running in WORKER mode")
        # Pre-warm fal.ai endpoints (STT + TTS) before accepting jobs
        asyncio.run(_prewarm_endpoints())
        _start_keepalive_thread()
        cli.run_app(
            WorkerOptions(
                entrypoint_fnc=entrypoint,
                agent_name="voila-caller",
            )
        )
    elif "--session-id" in sys.argv:
        # Legacy local mode: spawn per session
        parser = argparse.ArgumentParser(description="Voila Caller Agent")
        parser.add_argument(
            "--session-id",
            required=True,
            help="Voila session ID for local mode",
        )
        args = parser.parse_args()

        print("[CallerAgent] Running in LOCAL mode")
        try:
            config = Config.from_env()
            config.validate()
        except (KeyError, ValueError) as e:
            print(f"Configuration error: {e}", file=sys.stderr)
            sys.exit(1)
        asyncio.run(run_caller_agent(args.session_id, config))
    else:
        # No args - show help
        print("Usage:")
        print("  Worker mode: python main.py start")
        print("  Local mode:  python main.py --session-id <session-id>")
        sys.exit(1)


if __name__ == "__main__":
    main()

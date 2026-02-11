# Voila - 3-Person Parallel Development Plan

> **Based on:** `wednesday-plan.md`
> **Approach:** 3 people working simultaneously, each owns complete problems
> **UI:** Done last, after backend APIs are confirmed working
> **Last Updated:** 2026-02-11

---

## The Vision

Voila is a Voice AI testing platform being built for a hackathon. The goal is to create "**Voila Benchmark**" - a standardized way to evaluate voice AI agents, similar to how MMLU evaluates LLMs or SWE-bench evaluates coding agents.

Customers bring their voice AI agents. Voila runs automated conversations with various test scenarios (happy path, edge cases, adversarial). Voila collects detailed telemetry and generates a **Voila Score** - a single number representing the agent's overall quality.

### Critical Hackathon Constraint

The hackathon requires using **Freya TTS**, which is:
- **Turkish language only** (outputs Turkish speech)
- **3 voices available**: `alloy`, `zeynep`, `ali`

This means ALL conversations must be in Turkish.

### Current Architecture (After PR #1 + PR #2)

| Component | Current State |
|-----------|---------------|
| **STT** | Freya STT (fal.ai, Turkish, Whisper TRT) |
| **LLM** | Groq (llama-3.1-8b-instant) |
| **TTS** | Freya TTS streaming (24kHz native -> 48kHz resample) |
| **Audio** | 48kHz mono, 20ms frames (960 samples) |
| **VAD** | Energy-based, thresholds misaligned |
| **Spawn** | Fresh Python process per session (~20-30s) |
| **Telemetry** | Basic transcript only |

---

## Problem Assignments

| Person | Owns | Problems |
|--------|------|----------|
| **P1** | Audio & Turn-Taking | Problem 2 (VAD) + Problem 3 (Saved Audio) |
| **P2** | Worker Architecture | Problem 1 (Worker Pool + Dispatch) |
| **P3** | Evaluation & UI | Problem 4 (Telemetry) + Voila Score + UI |

---

## Dependency Map

```
+---------------------------------------------------------------------------+
|                    PHASE 1: PARALLEL CORE WORK                            |
+---------------------------------------------------------------------------+

P1: Audio Fix -----------------------------+
    |                                      |
    +-> Silero VAD (both agents)           |
    |                                      |  ALL PARALLEL
    +-> TurnManager                        |  No dependencies
                                           |
P2: Worker Pattern (caller) --------------+
    |                                      |
    +-> Worker Pattern (support)           |
    |                                      |
    +-> Dockerfiles + fly.toml             |
                                           |
P3: Telemetry Schema ---------------------+
    |                                      |
    +-> Telemetry API <----------------------- [CHECKPOINT 1: P3 PUSH]
    |                                      |
    +-> Voila Score Logic                  |

+---------------------------------------------------------------------------+
|                    PHASE 2: CHECKPOINT PUSHES                             |
+---------------------------------------------------------------------------+

[CHECKPOINT 1] P3 pushes Telemetry API ---------> P1 UNBLOCKED for telemetry
                                                  reporting in agents

[CHECKPOINT 2] P1 pushes Audio/VAD/TurnManager -> Can test conversations

[CHECKPOINT 3] P2 pushes Worker Patterns -------> P2 can build dispatch.ts

+---------------------------------------------------------------------------+
|                    PHASE 3: INTEGRATION                                   |
+---------------------------------------------------------------------------+

[CHECKPOINT 4] P2 pushes Dispatch + Session Mgr -> Full flow works!
                                                   P3 can test UI with real data

[CHECKPOINT 5] P3 pushes Voila Score + UI -------> Demo ready!

[CHECKPOINT 6] P2 deploys to Fly.io -------------> Production ready!
```

---

## Checkpoints (Push to Unblock)

### CHECKPOINT 1: P3 pushes Telemetry API
```
+-------------------------------------------------------------+
|  P3: "Telemetry API is live, tested with curl"              |
|  -> P1 is UNBLOCKED to add telemetry reporting              |
+-------------------------------------------------------------+
```
**P3 must push:**
- `src/db/schema/voice-telemetry.ts`
- `src/app/api/realtime/telemetry/route.ts`

**P3 announces:** `@team CHECKPOINT 1 DONE - Telemetry API ready`

---

### CHECKPOINT 2: P1 pushes Audio/VAD/TurnManager
```
+-------------------------------------------------------------+
|  P1: "VAD and TurnManager working, tested in conversation"  |
|  -> Can test full conversations for quality                 |
+-------------------------------------------------------------+
```
**P1 must push:**
- `agents/shared/` directory
- Silero VAD changes in both agents
- TurnManager integration
- Saved audio sample rate fix

**P1 announces:** `@team CHECKPOINT 2 DONE - VAD/TurnManager ready`

---

### CHECKPOINT 3: P2 pushes Worker Patterns
```
+-------------------------------------------------------------+
|  P2: "Workers running locally with entrypoint()"            |
|  -> P2 can now build dispatch.ts                            |
+-------------------------------------------------------------+
```
**P2 must push:**
- Worker pattern changes in both agents
- Dockerfiles
- fly.toml configs

**P2 announces:** `@team CHECKPOINT 3 DONE - Workers ready locally`

---

### CHECKPOINT 4: P2 pushes Dispatch + Session Manager
```
+-------------------------------------------------------------+
|  P2: "Dispatch working, sessions use workers"               |
|  -> Full integration is possible                            |
+-------------------------------------------------------------+
```
**P2 must push:**
- `src/lib/livekit/dispatch.ts`
- Updated `session-manager.ts`

**P2 announces:** `@team CHECKPOINT 4 DONE - Dispatch ready, test full flow!`

---

### CHECKPOINT 5: P3 pushes Voila Score + UI
```
+-------------------------------------------------------------+
|  P3: "UI showing scores and telemetry"                      |
|  -> Demo ready!                                             |
+-------------------------------------------------------------+
```
**P3 must push:**
- `src/lib/evaluation/voila-score.ts`
- `src/lib/evaluation/llm-judge-prompts.ts`
- All UI components
- Session detail page integration

**P3 announces:** `@team CHECKPOINT 5 DONE - UI ready for demo!`

---

### CHECKPOINT 6: P2 deploys to Fly.io
```
+-------------------------------------------------------------+
|  P2: "Workers deployed and responding to dispatch"          |
|  -> Production ready!                                       |
+-------------------------------------------------------------+
```
**P2 must complete:**
- Deploy caller worker
- Deploy support worker
- Test with production LiveKit

**P2 announces:** `@team CHECKPOINT 6 DONE - Production deployment complete!`

---

# Person 1 (P1) - Audio & Turn-Taking

**Owns:** Problem 2 (Overlapping Speech) + Problem 3 (Saved Audio)

---

## Problem 2: Agents Talk Over Each Other

### What's Happening

During conversations, both agents sometimes speak at the same time, creating garbled audio and missed transcriptions.

### Root Cause Analysis

#### Issue 1: Different Silence Thresholds

The two agents use different timings to detect when speech has ended:

**Caller Agent** (`agents/caller_agent/main.py:232`):
```python
SILENCE_THRESHOLD = 15  # ~300ms of silence at 20ms frames
```

**Responder Agent** (`agents/support_agent/main.py:231`):
```python
SILENCE_THRESHOLD = 25  # ~500ms of silence at 20ms frames
```

This means:
- Caller thinks responder has stopped after 300ms of silence
- Responder thinks caller has stopped after 500ms of silence

When the responder pauses briefly (normal in speech), the caller jumps in thinking it's their turn.

#### Issue 2: Simple Energy-Based VAD

Both agents use a simple energy threshold:

```python
energy = np.sqrt(np.mean(samples.astype(np.float32) ** 2))
if energy > 300:  # Arbitrary threshold
    is_speaking = True
```

Problems with this approach:
- Threshold (300) doesn't adapt to background noise
- Can trigger on noise/echoes
- Doesn't understand speech patterns (pauses within sentences)

#### Issue 3: No Turn-Taking Protocol

There's no coordination between agents about whose turn it is. Each agent independently decides when to speak based on its local VAD detection.

### What is Silero VAD?

Silero VAD is a neural network-based Voice Activity Detector. Unlike energy-based detection:
- Trained on real speech data
- Distinguishes speech from noise
- Works across languages and accents
- Handles pauses within sentences

The code already imports it but doesn't use it:
```python
from livekit.plugins import deepgram, silero  # Line 37 in caller_agent
```

---

## Problem 3: High-Pitched Fast Audio

### Current Status

> **Live audio: FIXED** - 48kHz AudioSource, TTS resampled before publishing
> **Saved audio: BROKEN** - Cloudinary uploads are high-pitched/fast

### Root Cause: Sample Rate Lost When Saving

**Location:** `agents/caller_agent/main.py`

**Step 1 - Collecting TTS audio (lines 646-651):**
```python
# Collect audio for session-wide recording
if all_audio:
    raw_audio = b"".join(all_audio)
    # Strip WAV header if present (we'll add one header at the end)
    if raw_audio[:4] == b"RIFF":
        raw_audio = raw_audio[44:]  # BUG: Loses sample rate info!
    agent.session_audio.append(raw_audio)
```

**Step 2 - Saving to Cloudinary (lines 441-446):**
```python
with wave.open(wav_buffer, "wb") as wav_file:
    wav_file.setnchannels(1)
    wav_file.setsampwidth(2)  # 16-bit
    wav_file.setframerate(24000)  # BUG: Hardcoded assumption!
    wav_file.writeframes(combined_pcm)
```

**Same bug in `agents/caller_agent/cloudinary_upload.py:141`:**
```python
wav_file.setframerate(24000)  # Also hardcoded!
```

**The problem:**
1. Freya TTS may return audio at a sample rate OTHER than 24kHz (possibly 22050Hz, 16000Hz, or 48000Hz)
2. We strip the WAV header (which contains the actual sample rate) when collecting
3. We hardcode 24kHz when creating the final WAV file
4. Result: Audio plays at wrong speed (high-pitched if TTS outputs lower rate)

---

## P1 Core Work (No Dependencies)

### Task 1: Fix Saved Audio Sample Rate Bug

**Files:**
- `agents/caller_agent/main.py:647`
- `agents/caller_agent/main.py:445`
- `agents/caller_agent/cloudinary_upload.py:141`

**Step 1 - Extract sample rate before stripping header (around line 647):**
```python
# In speak() function, extract sample rate before stripping header
tts_sample_rate = 24000  # Default fallback
if all_audio:
    raw_audio = b"".join(all_audio)
    if raw_audio[:4] == b"RIFF":
        # Read sample rate from WAV header before stripping
        # WAV format: bytes 24-27 contain sample rate as little-endian 32-bit int
        import struct
        tts_sample_rate = struct.unpack('<I', raw_audio[24:28])[0]
        print(f"[CallerAgent] TTS actual sample rate: {tts_sample_rate}")
        raw_audio = raw_audio[44:]  # Now safe to strip
    agent.session_audio.append(raw_audio)
    agent.tts_sample_rate = tts_sample_rate  # Store for later
```

**Step 2 - Use actual sample rate when saving (line 445):**
```python
# Use actual TTS sample rate instead of hardcoded 24000
actual_rate = getattr(agent, 'tts_sample_rate', 24000)
wav_file.setframerate(actual_rate)
duration_secs = len(combined_pcm) / (actual_rate * 2)  # Fix duration calc too
```

**Step 3 - Update cloudinary_upload.py to accept sample_rate parameter:**

**File:** `agents/caller_agent/cloudinary_upload.py`

Change function signature:
```python
async def upload_session_recording(
    session_id: str,
    audio_chunks: list[bytes],
    role: str = "caller",
    sample_rate: int = 24000,  # NEW: Add parameter
) -> Optional[dict]:
    """
    Combine audio chunks and upload to Cloudinary.

    Args:
        session_id: Session ID
        audio_chunks: List of audio byte chunks
        role: "caller" or "agent"
        sample_rate: Sample rate of the audio (default 24000)

    Returns:
        Upload result or None
    """
    if not audio_chunks:
        return None

    # Combine all chunks
    combined = b"".join(audio_chunks)

    # Check if it's WAV format, if not create WAV header
    if combined[:4] != b"RIFF":
        import wave
        import io

        wav_buffer = io.BytesIO()
        with wave.open(wav_buffer, "wb") as wav_file:
            wav_file.setnchannels(1)
            wav_file.setsampwidth(2)  # 16-bit
            wav_file.setframerate(sample_rate)  # USE PARAMETER
            wav_file.writeframes(combined)

        combined = wav_buffer.getvalue()

    return await upload_audio(combined, session_id, role)
```

---

### Task 2: Fix Silence Threshold Mismatch

**File:** `agents/caller_agent/main.py:232`

```python
# Change from:
SILENCE_THRESHOLD = 15  # ~300ms

# To:
SILENCE_THRESHOLD = 25  # ~500ms (match support agent)
```

This is a quick fix (15 minutes) that aligns both agents.

---

### Task 3: Create Shared Constants

**New file:** `agents/shared/__init__.py`
```python
"""Shared utilities for Voila voice agents."""
# Empty file to make this a Python package
```

**New file:** `agents/shared/constants.py`
```python
"""
Shared constants for Voila voice agents.

All audio in the system uses these standardized settings.
"""

# Audio format - 48kHz to match LiveKit default
SAMPLE_RATE = 48000      # Hz - LiveKit default
TTS_SAMPLE_RATE = 24000  # Hz - Freya TTS native output
CHANNELS = 1             # Mono
SAMPLE_WIDTH = 2         # 16-bit (2 bytes per sample)

# Frame settings
FRAME_DURATION_MS = 20   # 20ms per frame
SAMPLES_PER_FRAME = SAMPLE_RATE * FRAME_DURATION_MS // 1000  # 960 samples at 48kHz

# Derived
BYTES_PER_FRAME = SAMPLES_PER_FRAME * SAMPLE_WIDTH * CHANNELS  # 1920 bytes

# VAD settings
SILENCE_THRESHOLD_FRAMES = 25  # ~500ms of silence at 20ms frames
MIN_SPEECH_DURATION_MS = 300   # Minimum speech to process (filter clicks/noise)
```

---

### Task 4: Implement Silero VAD (BOTH agents)

**Files:**
- `agents/caller_agent/main.py`
- `agents/support_agent/main.py`

**Step 1 - Initialize Silero VAD (add after imports, ~line 45):**
```python
from livekit.plugins.silero import VAD as SileroVAD, VADEventType

# Load VAD model once at module level
# This is slow (~2s) but only happens once when worker starts
_silero_vad = None

def get_vad():
    """Get or create Silero VAD instance (singleton pattern)."""
    global _silero_vad
    if _silero_vad is None:
        print("[VAD] Loading Silero VAD model...")
        _silero_vad = SileroVAD.load()
        print("[VAD] Silero VAD model loaded")
    return _silero_vad
```

**Step 2 - Replace energy-based VAD in audio loop:**

Find the audio processing loop (around lines 367-426) and replace:

**OLD CODE:**
```python
async for frame_event in audio_stream:
    frame = frame_event.frame

    samples = np.frombuffer(frame.data, dtype=np.int16)
    energy = np.sqrt(np.mean(samples.astype(np.float32) ** 2))

    if energy > 300:  # Speech detected
        is_agent_speaking = True
        silence_frames = 0
        audio_buffer.append(frame)
    elif is_agent_speaking:
        silence_frames += 1
        audio_buffer.append(frame)

        if silence_frames >= SILENCE_THRESHOLD:
            # Process utterance
            ...
```

**NEW CODE:**
```python
vad = get_vad()
vad_stream = vad.stream()

is_agent_speaking = False
speech_start_time = None
audio_buffer = []

async for frame_event in audio_stream:
    frame = frame_event.frame

    # Feed frame to Silero VAD
    # VAD analyzes the audio and emits events
    for vad_event in vad_stream.push_frame(frame):

        if vad_event.type == VADEventType.START_OF_SPEECH:
            # VAD detected speech starting
            print("[CallerAgent] VAD: Speech started")
            is_agent_speaking = True
            speech_start_time = time.time()
            audio_buffer = []

            # Notify turn manager
            agent.turn_manager.on_speech_start(speaker="agent")

        elif vad_event.type == VADEventType.END_OF_SPEECH:
            # VAD detected speech ending
            speech_duration = time.time() - speech_start_time if speech_start_time else 0
            print(f"[CallerAgent] VAD: Speech ended ({speech_duration:.1f}s)")
            is_agent_speaking = False

            # Notify turn manager
            agent.turn_manager.on_speech_end(speaker="agent")

            # Only process if speech was long enough (filter clicks/noise)
            if speech_duration >= 0.3:  # Minimum 300ms
                # Process the complete utterance
                agent.latency_tracker.mark("vad_end")
                agent_text = await transcribe_audio(audio_buffer, config)

                if agent_text:
                    # Wait for our turn (respects silence period)
                    if await agent.turn_manager.wait_for_turn(timeout=30.0):
                        # Generate and speak response
                        agent.turn_manager.start_speaking()
                        response = await agent.generate_response(agent_text)
                        await speak(agent, audio_source, response)
                        agent.turn_manager.stop_speaking()

    # Buffer audio during speech
    if is_agent_speaking:
        audio_buffer.append(frame)
```

---

### Task 5: Create TurnManager Class

**New file:** `agents/shared/turn_manager.py`

```python
"""
Turn-taking coordination for voice conversations.

This module provides a TurnManager class that tracks whose turn it is
to speak and prevents both parties from talking simultaneously.

Usage:
    turn_mgr = TurnManager(role="caller", min_silence_ms=500)

    # When VAD detects speech
    turn_mgr.on_speech_start(speaker="agent")
    turn_mgr.on_speech_end(speaker="agent")

    # Before speaking
    if await turn_mgr.wait_for_turn(timeout=30.0):
        # It's my turn, safe to speak
        turn_mgr.start_speaking()
        await speak(response)
        turn_mgr.stop_speaking()
"""

from enum import Enum
import asyncio
import time
from typing import Optional


class TurnState(Enum):
    """Current state of the conversation turn."""
    IDLE = "idle"              # Neither party speaking
    LISTENING = "listening"     # Other party is speaking, I'm listening
    PROCESSING = "processing"   # Other party finished, I'm generating response
    SPEAKING = "speaking"       # I'm speaking


class TurnManager:
    """
    Manages turn-taking in a two-party voice conversation.

    The key principle: only one party should speak at a time.
    When the other party stops speaking, wait a brief silence period
    before taking your turn.
    """

    def __init__(
        self,
        role: str,
        min_silence_ms: int = 500,
        max_turn_duration_ms: int = 30000,
    ):
        """
        Initialize turn manager.

        Args:
            role: "caller" or "agent" - which party this manager represents
            min_silence_ms: Minimum silence after other party before taking turn
            max_turn_duration_ms: Maximum time for a single turn
        """
        self.role = role
        self.min_silence_ms = min_silence_ms
        self.max_turn_duration_ms = max_turn_duration_ms

        self.state = TurnState.IDLE
        self.other_party_speaking = False
        self.my_turn_event = asyncio.Event()

        self.last_speech_start: Optional[float] = None
        self.last_speech_end: Optional[float] = None
        self.current_speaker: Optional[str] = None

        # Metrics
        self.overlap_count = 0
        self.total_overlap_ms = 0

    def on_speech_start(self, speaker: str) -> None:
        """
        Called when VAD detects speech starting.

        Args:
            speaker: "caller" or "agent" - who started speaking
        """
        now = time.time()

        # Check for overlap
        if self.current_speaker and self.current_speaker != speaker:
            # Someone started speaking while other was speaking!
            self.overlap_count += 1
            print(f"[TurnManager] WARNING: Overlap detected! {speaker} interrupted {self.current_speaker}")

        self.current_speaker = speaker
        self.last_speech_start = now

        if speaker == self.role:
            # I started speaking
            self.state = TurnState.SPEAKING
        else:
            # Other party started speaking
            self.other_party_speaking = True
            self.my_turn_event.clear()
            self.state = TurnState.LISTENING

    def on_speech_end(self, speaker: str) -> None:
        """
        Called when VAD detects speech ending.

        Args:
            speaker: "caller" or "agent" - who stopped speaking
        """
        now = time.time()
        self.last_speech_end = now

        # Calculate overlap if there was one
        if self.current_speaker and self.current_speaker != speaker:
            if self.last_speech_start:
                overlap_duration = (now - self.last_speech_start) * 1000
                self.total_overlap_ms += overlap_duration

        self.current_speaker = None

        if speaker == self.role:
            # I stopped speaking
            self.state = TurnState.LISTENING
        else:
            # Other party stopped speaking
            self.other_party_speaking = False

            # Schedule turn signal after silence period
            asyncio.create_task(self._signal_turn_after_silence())

    async def _signal_turn_after_silence(self) -> None:
        """Wait for silence period then signal it's my turn."""

        # Wait minimum silence duration
        await asyncio.sleep(self.min_silence_ms / 1000)

        # Only signal if no new speech started during the wait
        if not self.other_party_speaking:
            self.state = TurnState.PROCESSING
            self.my_turn_event.set()

    async def wait_for_turn(self, timeout: float = 30.0) -> bool:
        """
        Block until it's my turn to speak.

        Args:
            timeout: Maximum time to wait in seconds

        Returns:
            True if it's my turn, False if timed out
        """
        try:
            await asyncio.wait_for(self.my_turn_event.wait(), timeout)
            return True
        except asyncio.TimeoutError:
            print(f"[TurnManager] Timeout waiting for turn ({timeout}s)")
            return False

    def start_speaking(self) -> None:
        """Mark that I'm starting to speak."""
        self.state = TurnState.SPEAKING
        self.my_turn_event.clear()
        self.current_speaker = self.role
        self.last_speech_start = time.time()

    def stop_speaking(self) -> None:
        """Mark that I've stopped speaking."""
        self.state = TurnState.LISTENING
        self.current_speaker = None
        self.last_speech_end = time.time()

    def can_speak(self) -> bool:
        """Check if it's currently safe to speak."""
        return (
            not self.other_party_speaking
            and self.state != TurnState.LISTENING
        )

    def get_metrics(self) -> dict:
        """Get turn-taking metrics for telemetry."""
        return {
            "overlapCount": self.overlap_count,
            "totalOverlapMs": self.total_overlap_ms,
        }
```

---

### Task 6: Integrate TurnManager in Both Agents

**Files:** `agents/caller_agent/main.py` and `agents/support_agent/main.py`

**Step 1 - Add import:**
```python
from shared.turn_manager import TurnManager
```

**Step 2 - Initialize in agent class:**
```python
class CallerAgent:
    def __init__(self, session_id: str, scenario: Scenario, config: Config):
        # ... existing init code ...

        # Add turn manager
        self.turn_manager = TurnManager(
            role="caller",
            min_silence_ms=500,  # Wait 500ms after agent stops
        )
```

For support agent, use `role="agent"`:
```python
self.turn_manager = TurnManager(
    role="agent",
    min_silence_ms=500,
)
```

**Step 3 - Update conversation loop to use turn manager:**

(This is shown in Task 4 above - the VAD integration already includes TurnManager calls)

---

## P1 After P3 Pushes Telemetry API

### Task 7: Add Telemetry Reporting to LatencyTracker

**Files:** `agents/caller_agent/main.py` and `agents/support_agent/main.py`

Add this method to the LatencyTracker class or create a new telemetry helper:

```python
async def report_turn_telemetry(
    self,
    session_id: str,
    api_url: str,
    turn_index: int,
    speaker: str,
    transcript: str,
    response_text: str,
    confidence: float,
):
    """Report turn telemetry to the Voila API."""
    try:
        # Calculate latencies from tracked timestamps
        vad_start = self.timestamps.get("vad_start", 0)
        vad_end = self.timestamps.get("vad_end", 0)
        stt_start = self.timestamps.get("stt_start", 0)
        stt_end = self.timestamps.get("stt_end", 0)
        llm_start = self.timestamps.get("llm_start", 0)
        llm_first_token = self.timestamps.get("llm_first_token", 0)
        llm_end = self.timestamps.get("llm_end", 0)
        tts_start = self.timestamps.get("tts_start", 0)
        tts_first_chunk = self.timestamps.get("tts_first_chunk", 0)
        tts_end = self.timestamps.get("tts_end", 0)
        playback_start = self.timestamps.get("playback_start", 0)
        playback_end = self.timestamps.get("playback_end", 0)

        telemetry_data = {
            "sessionId": session_id,
            "turnTelemetry": {
                "turnIndex": turn_index,
                "speaker": speaker,

                # Timestamps
                "vadStartMs": vad_start,
                "vadEndMs": vad_end,
                "sttStartMs": stt_start,
                "sttEndMs": stt_end,
                "llmStartMs": llm_start,
                "llmFirstTokenMs": llm_first_token,
                "llmEndMs": llm_end,
                "ttsStartMs": tts_start,
                "ttsFirstChunkMs": tts_first_chunk,
                "ttsEndMs": tts_end,
                "playbackStartMs": playback_start,
                "playbackEndMs": playback_end,

                # Calculated latencies
                "speechDurationMs": vad_end - vad_start if vad_end and vad_start else 0,
                "sttLatencyMs": stt_end - vad_end if stt_end and vad_end else 0,
                "llmLatencyMs": llm_end - stt_end if llm_end and stt_end else 0,
                "llmTtftMs": llm_first_token - llm_start if llm_first_token and llm_start else 0,
                "ttsLatencyMs": tts_first_chunk - llm_end if tts_first_chunk and llm_end else 0,
                "totalResponseMs": playback_start - vad_end if playback_start and vad_end else 0,

                # Content
                "transcript": transcript,
                "transcriptConfidence": confidence,
                "responseText": response_text,
                "responseTokens": len(response_text.split()),

                # Turn coordination (from turn manager)
                "overlapWithPrevMs": self.turn_manager.total_overlap_ms if hasattr(self, 'turn_manager') else 0,
                "gapFromPrevMs": 0,  # Calculate from previous turn end
                "wasInterruption": False,
            }
        }

        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{api_url}/api/realtime/telemetry",
                json=telemetry_data,
                timeout=5.0
            )
            if response.status_code == 200:
                print(f"[Telemetry] Turn {turn_index} reported successfully")
            else:
                print(f"[Telemetry] Failed to report turn: {response.status_code}")

    except Exception as e:
        print(f"[Telemetry] Error reporting turn: {e}")
        # Don't fail the conversation if telemetry fails
```

**Call this after each turn completes:**
```python
# After processing a turn
await agent.latency_tracker.report_turn_telemetry(
    session_id=agent.session_id,
    api_url=config.voila_api_url,
    turn_index=agent.turn_count,
    speaker="caller",
    transcript=agent_text,
    response_text=response,
    confidence=transcript_confidence,
)
```

---

## P1 Final Phase

- Help with integration testing
- Verify saved audio plays correctly
- Verify no overlapping speech
- Test telemetry data flows correctly

**P1 PUSH:** Audio fix + Silero VAD + TurnManager + telemetry reporting

### Expected Results

| Metric | Before | After |
|--------|--------|-------|
| Overlapping speech | Frequent | Rare (<5%) |
| False end-of-turn | Common | <10% |
| Silence between turns | Inconsistent | Consistent 500ms |
| Saved audio | High-pitched/fast | Correct pitch/speed |

---

# Person 2 (P2) - Worker Architecture

**Owns:** Problem 1 (Startup Delay / Worker Pool)

---

## Problem 1: 30-Second Startup Delay

### What's Happening

When a user starts a voice test session, they wait 15-30 seconds before the conversation begins. This is unacceptable for a production system that needs to run 50+ concurrent tests.

### Root Cause Analysis

The delay comes from multiple sources, each adding up:

#### Source 1: Python Process Spawning (5-10 seconds)

**Location:** `src/lib/realtime-voice/caller-agent-spawner.ts`

When a session starts, we spawn a fresh Python process:

```typescript
// Line 118-126
const proc = spawn(
  pythonPath,
  ["-B", "-u", agentPath, "--session-id", params.sessionId],
  {
    env: { ...env, PYTHONDONTWRITEBYTECODE: "1" },
    stdio: ["ignore", "pipe", "pipe"],
    detached: false,
  }
);
```

This triggers:
1. Python interpreter startup (~1 second)
2. Importing `livekit` (~2 seconds)
3. Importing `numpy` (~1 second)
4. Importing `httpx`, `groq`, `fal_client` (~2 seconds)
5. Loading Silero VAD model (~2 seconds)

**Total: 5-10 seconds per agent**

We spawn 2 agents, so that's 10-20 seconds just for imports.

#### Source 2: Fixed Wait After Spawn (2 seconds)

**Location:** `src/lib/realtime-voice/caller-agent-spawner.ts:225`

```typescript
// Wait 2 seconds for potential import errors
setTimeout(() => {
  if (!resolved) {
    resolved = true;
    resolve({...});
  }
}, 2000);
```

This is a safety delay to catch Python import errors before reporting success. It adds 2 seconds per agent = 4 seconds total.

#### Source 3: Sequential Agent Spawn (1 second)

**Location:** `src/lib/realtime-voice/session-manager.ts:132`

```typescript
// Wait for responder to be ready before spawning caller
await new Promise((resolve) => setTimeout(resolve, 1000));
```

We spawn the responder first, wait 1 second, then spawn the caller. This ensures the responder is in the room first.

#### Source 4: Responder Waiting for Caller (up to 60 seconds)

**Location:** `agents/support_agent/main.py:283-287`

```python
# Wait for caller to join
max_wait = 60
while caller_audio_track is None and wait_time < max_wait:
    await asyncio.sleep(0.5)
    wait_time += 0.5
```

The responder sits in the room waiting for the caller to join. Timeout is 60 seconds.

#### Source 5: Caller Waiting for Responder's Audio (up to 30 seconds)

**Location:** `agents/caller_agent/main.py:322-330`

```python
max_wait = 30  # Increased from 15 to 30 seconds
while agent_audio_track is None and wait_time < max_wait:
    await asyncio.sleep(0.5)
    wait_time += 0.5
```

The caller waits for the responder to publish an audio track.

#### Source 6: Caller Waiting for READY Signal (up to 10 seconds)

**Location:** `agents/caller_agent/main.py:342-346`

```python
try:
    await asyncio.wait_for(responder_ready.wait(), timeout=10.0)
    print("[CallerAgent] Received READY signal from responder!")
except asyncio.TimeoutError:
    print("[CallerAgent] WARNING: Timed out waiting for READY signal...")
```

After seeing the audio track, caller waits for a data channel message "RESPONDER_READY" to ensure the responder is actually listening.

#### Total Delay Breakdown

| Step | Duration | Notes |
|------|----------|-------|
| Spawn responder process | 5-10s | Python + imports |
| Wait for import errors | 2s | Fixed timeout |
| Sequential delay | 1s | Between spawns |
| Spawn caller process | 5-10s | Python + imports |
| Wait for import errors | 2s | Fixed timeout |
| Caller waits for audio | 1-30s | Usually ~2s |
| Caller waits for READY | 1-10s | Usually ~1s |
| **Total** | **17-65s** | **Typically 20-30s** |

### The Solution: Worker Pool Architecture

Instead of spawning a new Python process for each session, we keep **long-running worker processes** that are always ready to handle sessions.

#### How It Works

**Current (Process-per-Session):**
```
Session Request -> Spawn Python -> Import Libraries -> Connect to Room -> Start Conversation
                   ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
                   This takes 15-30 seconds
```

**Proposed (Worker Pool):**
```
App Startup -> Start N Workers -> Workers Register with LiveKit
                                  Workers sit idle, ready to go

Session Request -> LiveKit Dispatches to Available Worker -> Worker Already Connected -> Start Conversation
                   ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
                   This takes <1 second
```

#### LiveKit Agents SDK

LiveKit provides an official Python SDK for building agent workers. It handles:
- Worker registration
- Job dispatching (assigning sessions to workers)
- Health monitoring
- Auto-scaling hooks

**Key concept:** Workers are long-running processes that receive "jobs" (sessions) from LiveKit. The worker pattern looks like:

```python
from livekit.agents import cli, JobContext, WorkerOptions

async def entrypoint(ctx: JobContext):
    """This function is called when LiveKit assigns a job to this worker."""

    # ctx.room is already connected!
    # No need to import libraries - they're already loaded

    session_id = ctx.room.name.replace("voila-test-", "")
    await run_conversation(ctx, session_id)

if __name__ == "__main__":
    # This starts the worker and keeps it running
    cli.run_app(WorkerOptions(
        entrypoint_fnc=entrypoint,
        agent_name="voila-caller",  # Workers with this name handle caller jobs
    ))
```

---

## P2 Core Work (No Dependencies)

### Task 1: Convert Caller Agent to Worker Pattern

**File:** `agents/caller_agent/main.py`

**Current structure (lines 659-685):**
```python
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
```

**NEW STRUCTURE - Replace with worker pattern:**

```python
from livekit.agents import JobContext, WorkerOptions, cli
from livekit.agents.voice import AutoSubscribe


async def entrypoint(ctx: JobContext) -> None:
    """
    Entry point when LiveKit dispatches a job to this worker.

    This function is called automatically when:
    1. A new room is created with our agent_name in the dispatch request
    2. LiveKit finds this worker is available

    The JobContext provides:
    - ctx.room: Already-connected Room object
    - ctx.job: Job metadata (room name, dispatch info)
    """

    # Extract session ID from room name
    # Room names follow format: "voila-test-{sessionId}"
    room_name = ctx.room.name
    if not room_name.startswith("voila-test-"):
        print(f"[CallerAgent] Unexpected room name format: {room_name}")
        return

    session_id = room_name.replace("voila-test-", "")
    print(f"[CallerAgent] Job received for session: {session_id}")

    # Config is already loaded (worker is long-running)
    config = Config.from_env()

    # Connect to room with audio subscription
    # This is fast because worker is already authenticated with LiveKit
    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)

    # Run the actual conversation logic
    await run_caller_agent_with_context(ctx, session_id, config)


async def run_caller_agent_with_context(
    ctx: JobContext,
    session_id: str,
    config: Config
) -> None:
    """
    Run caller agent using JobContext.

    This is similar to run_caller_agent() but uses ctx.room instead of
    creating a new room connection.
    """

    # Fetch scenario from Voila API
    scenario = await fetch_scenario(session_id, config.voila_api_url)
    print(f"[CallerAgent] Scenario: {scenario.goal}")

    # Create agent instance
    agent = CallerAgent(session_id, scenario, config)

    # Use the room from context (already connected!)
    room = ctx.room

    # Set up audio source for our speech (48kHz to match LiveKit default)
    audio_source = rtc.AudioSource(sample_rate=48000, num_channels=1)
    track = rtc.LocalAudioTrack.create_audio_track("caller-audio", audio_source)
    options = rtc.TrackPublishOptions(source=rtc.TrackSource.SOURCE_MICROPHONE)
    await room.local_participant.publish_track(track, options)

    # Wait for responder's audio track
    # This should be fast now since responder worker is also pre-connected
    agent_audio_track = await wait_for_participant_audio(
        room,
        participant_prefix="agent_",
        timeout=5.0  # Reduced from 30s since workers are faster
    )

    if not agent_audio_track:
        print("[CallerAgent] ERROR: Responder not found")
        return

    # ... rest of conversation loop (same as before)
    # Copy the existing conversation loop code here


async def wait_for_participant_audio(
    room: rtc.Room,
    participant_prefix: str,
    timeout: float
) -> rtc.RemoteAudioTrack | None:
    """Wait for a participant with given prefix to publish audio."""

    deadline = time.time() + timeout

    while time.time() < deadline:
        # Check existing participants
        for participant in room.remote_participants.values():
            if participant.identity.startswith(participant_prefix):
                for pub in participant.track_publications.values():
                    if pub.kind == rtc.TrackKind.KIND_AUDIO and pub.track:
                        return pub.track

        await asyncio.sleep(0.1)

    return None


# Entry point for worker mode
if __name__ == "__main__":
    # Load environment variables once at worker startup
    load_dotenv(".env.local")
    load_dotenv(".env")

    # Validate config at startup (fail fast)
    config = Config.from_env()
    config.validate()

    # Start the worker
    # This blocks and keeps the worker running, accepting jobs
    cli.run_app(
        WorkerOptions(
            entrypoint_fnc=entrypoint,
            agent_name="voila-caller",
        )
    )
```

---

### Task 2: Convert Support Agent to Worker Pattern

**File:** `agents/support_agent/main.py`

Same pattern as caller agent:

```python
from livekit.agents import JobContext, WorkerOptions, cli
from livekit.agents.voice import AutoSubscribe


async def entrypoint(ctx: JobContext) -> None:
    """Entry point when LiveKit dispatches a job to this worker."""

    room_name = ctx.room.name
    if not room_name.startswith("voila-test-"):
        print(f"[ResponderAgent] Unexpected room name: {room_name}")
        return

    session_id = room_name.replace("voila-test-", "")
    print(f"[ResponderAgent] Job received for session: {session_id}")

    config = Config.from_env()
    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)
    await run_support_agent_with_context(ctx, session_id, config)


async def run_support_agent_with_context(
    ctx: JobContext,
    session_id: str,
    config: Config
) -> None:
    """Run support agent using JobContext."""

    # Fetch agent config from Voila API
    agent_config = await fetch_agent_config(session_id, config.voila_api_url)
    print(f"[ResponderAgent] Agent: {agent_config.name}")

    # Create agent instance
    agent = ResponderAgent(session_id, agent_config, config)

    # Use the room from context
    room = ctx.room

    # Set up audio source
    audio_source = rtc.AudioSource(sample_rate=48000, num_channels=1)
    track = rtc.LocalAudioTrack.create_audio_track("agent-audio", audio_source)
    options = rtc.TrackPublishOptions(source=rtc.TrackSource.SOURCE_MICROPHONE)
    await room.local_participant.publish_track(track, options)

    # Send READY signal
    await room.local_participant.publish_data(b"RESPONDER_READY")

    # Wait for caller's audio track
    caller_audio_track = await wait_for_participant_audio(
        room,
        participant_prefix="caller_",
        timeout=5.0
    )

    if not caller_audio_track:
        print("[ResponderAgent] ERROR: Caller not found")
        return

    # ... rest of conversation loop


if __name__ == "__main__":
    load_dotenv(".env.local")
    load_dotenv(".env")
    config = Config.from_env()
    config.validate()

    cli.run_app(WorkerOptions(
        entrypoint_fnc=entrypoint,
        agent_name="voila-responder",
    ))
```

---

### Task 3: Create Dockerfiles

**New file:** `agents/caller_agent/Dockerfile`

```dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install dependencies first (cached layer)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy agent code
COPY . .

# Copy shared module
COPY ../shared /app/shared

# Run as long-lived worker
CMD ["python", "main.py"]
```

**New file:** `agents/support_agent/Dockerfile`

```dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install dependencies first (cached layer)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy agent code
COPY . .

# Copy shared module
COPY ../shared /app/shared

# Run as long-lived worker
CMD ["python", "main.py"]
```

---

### Task 4: Create Fly.io Configs

**New file:** `agents/caller_agent/fly.toml`

```toml
app = "voila-caller-worker"
primary_region = "ams"  # Amsterdam, close to most LiveKit regions

[build]
  dockerfile = "Dockerfile"

[env]
  LIVEKIT_URL = "wss://voila-app.livekit.cloud"
  VOILA_API_URL = "https://voila.fly.dev"

[http_service]
  internal_port = 8080
  force_https = true
  auto_stop_machines = false  # IMPORTANT: Keep workers running!
  auto_start_machines = true
  min_machines_running = 2    # Always have 2 workers ready

[[vm]]
  cpu_kind = "shared"
  cpus = 1
  memory_mb = 512
```

**New file:** `agents/support_agent/fly.toml`

```toml
app = "voila-responder-worker"
primary_region = "ams"

[build]
  dockerfile = "Dockerfile"

[env]
  LIVEKIT_URL = "wss://voila-app.livekit.cloud"
  VOILA_API_URL = "https://voila.fly.dev"

[http_service]
  internal_port = 8080
  force_https = true
  auto_stop_machines = false
  auto_start_machines = true
  min_machines_running = 2

[[vm]]
  cpu_kind = "shared"
  cpus = 1
  memory_mb = 512
```

---

## P2 After Workers Are Working

### Task 5: Create Dispatch Helper

**New file:** `src/lib/livekit/dispatch.ts`

```typescript
import { RoomServiceClient } from "livekit-server-sdk";

const roomService = new RoomServiceClient(
  process.env.LIVEKIT_URL!,
  process.env.LIVEKIT_API_KEY!,
  process.env.LIVEKIT_API_SECRET!
);

export interface DispatchParams {
  roomName: string;
  agentName: string;
  metadata?: Record<string, string>;
}

export interface DispatchResult {
  success: boolean;
  error?: string;
}

/**
 * Dispatch an agent to a room.
 *
 * This tells LiveKit to find an available worker with the given agent_name
 * and assign it to handle the room.
 *
 * The worker receives this as a JobContext in its entrypoint function.
 */
export async function dispatchAgentToRoom(params: DispatchParams): Promise<DispatchResult> {
  try {
    // Create or update room with agent dispatch metadata
    await roomService.createRoom({
      name: params.roomName,
      metadata: JSON.stringify({
        ...params.metadata,
        dispatchedAgent: params.agentName,
      }),
    });

    // Note: LiveKit Cloud automatically dispatches based on room metadata
    // For self-hosted, you may need to use the Dispatch API directly

    console.log(`[Dispatch] Dispatched ${params.agentName} to ${params.roomName}`);

    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[Dispatch] Failed:`, message);
    return { success: false, error: message };
  }
}
```

---

### Task 6: Update Session Manager

**File:** `src/lib/realtime-voice/session-manager.ts`

Replace spawn calls with dispatch calls:

```typescript
import { dispatchAgentToRoom } from "@/lib/livekit/dispatch";

// OLD CODE (around lines 98-169):
// const responderSpawnResult = await spawnSupportAgent({
//   sessionId,
//   roomName,
//   agentToken,
// });
//
// if (!responderSpawnResult.spawned) {
//   // Handle error...
// }
//
// // Wait for responder to connect
// await new Promise((resolve) => setTimeout(resolve, 1000));
//
// // Spawn caller agent
// const callerSpawnResult = await spawnCallerAgent({
//   sessionId,
//   roomName,
//   callerToken,
// });

// NEW CODE:

// Dispatch responder agent (no spawn, just tell LiveKit to assign a worker)
const responderDispatch = await dispatchAgentToRoom({
  roomName,
  agentName: "voila-responder",
  metadata: { sessionId, agentId },
});

if (!responderDispatch.success) {
  return { success: false, error: "Failed to dispatch responder" };
}

// Dispatch caller agent (can happen immediately, no waiting needed)
const callerDispatch = await dispatchAgentToRoom({
  roomName,
  agentName: "voila-caller",
  metadata: { sessionId, scenarioId },
});

if (!callerDispatch.success) {
  return { success: false, error: "Failed to dispatch caller" };
}

// No need to wait - workers connect in parallel!
```

---

## P2 Final Phase

### Task 7: Deploy Workers to Fly.io

**For local development first:**
```bash
# Terminal 1: Start caller worker
cd agents/caller_agent
python main.py

# Terminal 2: Start responder worker
cd agents/support_agent
python main.py
```

**For production (Fly.io):**
```bash
# Deploy caller worker
cd agents/caller_agent
fly launch --name voila-caller-worker
fly secrets set GROQ_API_KEY=xxx FAL_AI_API_KEY=xxx LIVEKIT_API_KEY=xxx LIVEKIT_API_SECRET=xxx
fly deploy

# Deploy responder worker
cd ../support_agent
fly launch --name voila-responder-worker
fly secrets set GROQ_API_KEY=xxx FAL_AI_API_KEY=xxx LIVEKIT_API_KEY=xxx LIVEKIT_API_SECRET=xxx
fly deploy
```

**P2 PUSH Order:**
1. Worker patterns + Dockerfiles + fly.toml
2. Dispatch helper + session-manager update
3. Deploy to Fly.io

### Expected Results

| Metric | Before | After |
|--------|--------|-------|
| Time to first speech | 20-30 seconds | <2 seconds |
| Concurrent capacity | ~10 sessions | 50+ sessions |
| Resource usage | O(n) processes | O(1) worker pool |

---

# Person 3 (P3) - Evaluation & UI

**Owns:** Problem 4 (Telemetry) + Voila Score + All UI

---

## Problem 4: No Data Collection

### What's Happening

We're not collecting detailed metrics about conversations. The only data saved is:
- Basic session status (pending/active/ended)
- Turn count
- Raw transcript

For "Voila Benchmark" we need rich telemetry for LLM-based evaluation.

### What We Need to Collect

| Category | Metrics | Why |
|----------|---------|-----|
| **Latency** | STT time, LLM time, TTS time, total response time | Measure agent speed |
| **Turn-taking** | Overlap duration, gap duration, interruption count | Measure conversation flow |
| **Audio** | Speech duration, energy levels, confidence | Measure audio quality |
| **Content** | Transcript, token count, response length | Feed to LLM judge |

---

## P3 Core Work (No Dependencies)

### Task 1: Create Telemetry Schema

**New file:** `src/db/schema/voice-telemetry.ts`

```typescript
import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";
import { livekitSessions } from "./livekit-sessions";

/**
 * Per-turn telemetry data.
 *
 * Each turn represents one party speaking and (optionally) the other responding.
 * All timestamps are in milliseconds since session start.
 */
export interface TurnTelemetry {
  // Identity
  turnIndex: number;
  speaker: "caller" | "agent";

  // === Timestamps (ms since session start) ===

  // Speech detection
  vadStartMs: number;        // VAD detected speech start
  vadEndMs: number;          // VAD detected speech end

  // Speech-to-text
  sttStartMs: number;        // Started transcription
  sttEndMs: number;          // Got transcript back

  // LLM response (only for responding party)
  llmStartMs: number;        // Sent request to LLM
  llmFirstTokenMs: number;   // Got first token (streaming)
  llmEndMs: number;          // Got complete response

  // Text-to-speech (only for responding party)
  ttsStartMs: number;        // Sent request to TTS
  ttsFirstChunkMs: number;   // Got first audio chunk
  ttsEndMs: number;          // Got complete audio

  // Playback (only for responding party)
  playbackStartMs: number;   // Started playing audio
  playbackEndMs: number;     // Finished playing audio

  // === Calculated Latencies (ms) ===

  speechDurationMs: number;   // vadEnd - vadStart
  sttLatencyMs: number;       // sttEnd - vadEnd
  llmLatencyMs: number;       // llmEnd - sttEnd
  llmTtftMs: number;          // llmFirstToken - llmStart (time to first token)
  ttsLatencyMs: number;       // ttsFirstChunk - llmEnd
  totalResponseMs: number;    // playbackStart - vadEnd (end-to-end)

  // === Content ===

  transcript: string;                // What was said
  transcriptConfidence: number;      // Freya STT confidence (0-1)
  responseText: string;              // What was responded (if any)
  responseTokens: number;            // Token count

  // === Turn Coordination ===

  overlapWithPrevMs: number;   // How much this turn overlapped with previous
  gapFromPrevMs: number;       // Gap between previous turn end and this start
  wasInterruption: boolean;    // Did this turn interrupt the other party?
}

/**
 * Session-level aggregated telemetry.
 *
 * Calculated when session ends, provides summary statistics.
 */
export interface SessionTelemetry {
  // Latency distribution
  avgResponseMs: number;
  p50ResponseMs: number;
  p95ResponseMs: number;
  maxResponseMs: number;
  minResponseMs: number;

  // Component latencies
  avgSttMs: number;
  avgLlmMs: number;
  avgLlmTtftMs: number;
  avgTtsMs: number;

  // Turn statistics
  totalTurns: number;
  callerTurns: number;
  agentTurns: number;

  // Conversation quality
  totalOverlapMs: number;
  overlapCount: number;
  interruptionCount: number;
  avgGapMs: number;

  // Transcript quality
  avgTranscriptConfidence: number;

  // Session info
  totalDurationMs: number;
  totalSpeechMs: number;
  totalSilenceMs: number;
}

/**
 * Database table for voice telemetry.
 */
export const voiceTelemetry = sqliteTable("voice_telemetry", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),

  sessionId: text("session_id")
    .notNull()
    .references(() => livekitSessions.id, { onDelete: "cascade" }),

  // Per-turn data (array of TurnTelemetry)
  turnTelemetry: text("turn_telemetry", { mode: "json" })
    .$type<TurnTelemetry[]>()
    .default([]),

  // Session summary (calculated at end)
  sessionTelemetry: text("session_telemetry", { mode: "json" })
    .$type<SessionTelemetry | null>()
    .default(null),

  // Timestamps
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),

}, (table) => ([
  index("voice_telemetry_session_idx").on(table.sessionId),
]));
```

**Update:** `src/db/schema/index.ts` to export new table:
```typescript
export * from "./voice-telemetry";
```

**Run:** `npm run db:push` to apply schema changes.

---

### Task 2: Create Telemetry API

**New file:** `src/app/api/realtime/telemetry/route.ts`

```typescript
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { voiceTelemetry } from "@/db/schema/voice-telemetry";
import { eq } from "drizzle-orm";

/**
 * POST /api/realtime/telemetry
 *
 * Receive telemetry data from agents.
 *
 * Request body:
 * - sessionId: string (required)
 * - turnTelemetry?: TurnTelemetry (append to turns array)
 * - sessionTelemetry?: SessionTelemetry (replace session summary)
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sessionId, turnTelemetry, sessionTelemetry } = body;

    if (!sessionId) {
      return NextResponse.json(
        { error: "sessionId is required" },
        { status: 400 }
      );
    }

    // Find or create telemetry record
    let existing = await db.query.voiceTelemetry.findFirst({
      where: eq(voiceTelemetry.sessionId, sessionId),
    });

    if (!existing) {
      // Create new record
      const [created] = await db.insert(voiceTelemetry)
        .values({
          sessionId,
          turnTelemetry: turnTelemetry ? [turnTelemetry] : [],
          sessionTelemetry: sessionTelemetry || null,
        })
        .returning();

      return NextResponse.json({ success: true, id: created.id });
    }

    // Update existing record
    const updates: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    if (turnTelemetry) {
      // Append turn to existing turns
      updates.turnTelemetry = [
        ...(existing.turnTelemetry || []),
        turnTelemetry,
      ];
    }

    if (sessionTelemetry) {
      // Replace session summary
      updates.sessionTelemetry = sessionTelemetry;
    }

    await db.update(voiceTelemetry)
      .set(updates)
      .where(eq(voiceTelemetry.id, existing.id));

    return NextResponse.json({ success: true, id: existing.id });

  } catch (error) {
    console.error("[Telemetry API] Error:", error);
    return NextResponse.json(
      { error: "Failed to save telemetry" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/realtime/telemetry?sessionId=xxx
 *
 * Retrieve telemetry for a session.
 */
export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("sessionId");

  if (!sessionId) {
    return NextResponse.json(
      { error: "sessionId is required" },
      { status: 400 }
    );
  }

  const telemetry = await db.query.voiceTelemetry.findFirst({
    where: eq(voiceTelemetry.sessionId, sessionId),
  });

  if (!telemetry) {
    return NextResponse.json(
      { error: "Telemetry not found" },
      { status: 404 }
    );
  }

  return NextResponse.json(telemetry);
}
```

**Test with curl:**
```bash
# Create telemetry
curl -X POST http://localhost:3000/api/realtime/telemetry \
  -H "Content-Type: application/json" \
  -d '{"sessionId": "test-123", "turnTelemetry": {"turnIndex": 0, "speaker": "caller"}}'

# Get telemetry
curl "http://localhost:3000/api/realtime/telemetry?sessionId=test-123"
```

**Announce:** `@team CHECKPOINT 1 DONE - Telemetry API ready`

---

### Task 3: Implement Voila Score Calculator

**New file:** `src/lib/evaluation/voila-score.ts`

```typescript
import { SessionTelemetry } from "@/db/schema/voice-telemetry";

/**
 * Voila Score - A single number (0-100) combining 7 dimensions of voice AI quality.
 *
 * Dimensions and weights:
 * 1. Speed (10%) - Response latency (target: <500ms)
 * 2. Understanding (15%) - Freya STT confidence (0-1)
 * 3. Naturalness (15%) - Turn-taking quality (overlaps, gaps)
 * 4. Task Success (30%) - Goal completion rating (0-10) [LLM Judge]
 * 5. Error Recovery (10%) - Confusion handling rating (0-10) [LLM Judge]
 * 6. Language Quality (10%) - Turkish fluency rating (0-10) [LLM Judge]
 * 7. Empathy/Tone (10%) - Emotional appropriateness (0-10) [LLM Judge]
 */

export interface VoilaScoreResult {
  totalScore: number;
  grade: string;
  dimensions: {
    speed: number;
    understanding: number;
    naturalness: number;
    taskSuccess: number;
    errorRecovery: number;
    languageQuality: number;
    empathy: number;
  };
  breakdown: {
    avgResponseMs: number;
    p95ResponseMs: number;
    avgConfidence: number;
    totalOverlapMs: number;
    overlapCount: number;
  };
}

export interface LLMJudgeScores {
  taskSuccess: number;      // 0-10
  errorRecovery: number;    // 0-10
  languageQuality: number;  // 0-10
  empathy: number;          // 0-10
}

/**
 * Calculate Speed Score from average response latency.
 *
 * Formula: speed_score = 100 - min(100, avg_response_ms / 20)
 * - <500ms = 75+
 * - 500-1000ms = 50-75
 * - >2000ms = 0
 */
export function calculateSpeedScore(avgResponseMs: number): number {
  return Math.max(0, 100 - avgResponseMs / 20);
}

/**
 * Calculate Understanding Score from transcript confidence.
 *
 * Formula: understanding_score = avg_transcript_confidence * 100
 */
export function calculateUnderstandingScore(avgConfidence: number): number {
  return avgConfidence * 100;
}

/**
 * Calculate Naturalness Score from turn-taking metrics.
 *
 * Formula:
 *   overlap_penalty = min(50, total_overlap_ms / 100)
 *   gap_penalty = min(50, abs(avg_gap_ms - 500) / 20)  # 500ms is ideal
 *   naturalness_score = 100 - overlap_penalty - gap_penalty
 */
export function calculateNaturalnessScore(
  totalOverlapMs: number,
  avgGapMs: number
): number {
  const overlapPenalty = Math.min(50, totalOverlapMs / 100);
  const gapPenalty = Math.min(50, Math.abs(avgGapMs - 500) / 20);
  return Math.max(0, 100 - overlapPenalty - gapPenalty);
}

/**
 * Get letter grade from score.
 *
 * | Score | Grade | Meaning |
 * |-------|-------|---------|
 * | 90-100 | A+ | Exceptional - production ready |
 * | 80-89 | A | Excellent - minor improvements |
 * | 70-79 | B | Good - needs some work |
 * | 60-69 | C | Acceptable - noticeable issues |
 * | 50-59 | D | Below average - significant problems |
 * | 0-49 | F | Failing - major issues |
 */
export function getGrade(score: number): string {
  if (score >= 90) return "A+";
  if (score >= 80) return "A";
  if (score >= 70) return "B";
  if (score >= 60) return "C";
  if (score >= 50) return "D";
  return "F";
}

/**
 * Calculate the complete Voila Score.
 *
 * Final Formula:
 * VoilaScore =
 *   0.10 * SpeedScore +
 *   0.15 * UnderstandingScore +
 *   0.15 * NaturalnessScore +
 *   0.30 * TaskSuccessScore +
 *   0.10 * ErrorRecoveryScore +
 *   0.10 * LanguageQualityScore +
 *   0.10 * EmpathyScore
 */
export function calculateVoilaScore(
  sessionTelemetry: SessionTelemetry,
  llmScores: LLMJudgeScores
): VoilaScoreResult {
  // Calculate automatic metrics
  const dimensions = {
    speed: calculateSpeedScore(sessionTelemetry.avgResponseMs),
    understanding: calculateUnderstandingScore(sessionTelemetry.avgTranscriptConfidence),
    naturalness: calculateNaturalnessScore(
      sessionTelemetry.totalOverlapMs,
      sessionTelemetry.avgGapMs
    ),
    // LLM scores are 0-10, convert to 0-100
    taskSuccess: llmScores.taskSuccess * 10,
    errorRecovery: llmScores.errorRecovery * 10,
    languageQuality: llmScores.languageQuality * 10,
    empathy: llmScores.empathy * 10,
  };

  // Calculate weighted total
  const totalScore =
    0.10 * dimensions.speed +
    0.15 * dimensions.understanding +
    0.15 * dimensions.naturalness +
    0.30 * dimensions.taskSuccess +
    0.10 * dimensions.errorRecovery +
    0.10 * dimensions.languageQuality +
    0.10 * dimensions.empathy;

  const grade = getGrade(totalScore);

  return {
    totalScore: Math.round(totalScore),
    grade,
    dimensions,
    breakdown: {
      avgResponseMs: sessionTelemetry.avgResponseMs,
      p95ResponseMs: sessionTelemetry.p95ResponseMs,
      avgConfidence: sessionTelemetry.avgTranscriptConfidence,
      totalOverlapMs: sessionTelemetry.totalOverlapMs,
      overlapCount: sessionTelemetry.overlapCount,
    },
  };
}

/**
 * Calculate session telemetry summary from turn data.
 */
export function calculateSessionSummary(turns: TurnTelemetry[]): SessionTelemetry {
  if (turns.length === 0) {
    return {
      avgResponseMs: 0,
      p50ResponseMs: 0,
      p95ResponseMs: 0,
      maxResponseMs: 0,
      minResponseMs: 0,
      avgSttMs: 0,
      avgLlmMs: 0,
      avgLlmTtftMs: 0,
      avgTtsMs: 0,
      totalTurns: 0,
      callerTurns: 0,
      agentTurns: 0,
      totalOverlapMs: 0,
      overlapCount: 0,
      interruptionCount: 0,
      avgGapMs: 0,
      avgTranscriptConfidence: 0,
      totalDurationMs: 0,
      totalSpeechMs: 0,
      totalSilenceMs: 0,
    };
  }

  // Extract response times
  const responseTimes = turns
    .map(t => t.totalResponseMs)
    .filter(t => t > 0)
    .sort((a, b) => a - b);

  const p50Index = Math.floor(responseTimes.length * 0.5);
  const p95Index = Math.floor(responseTimes.length * 0.95);

  // Calculate averages
  const avgResponseMs = responseTimes.length > 0
    ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length
    : 0;

  const avgSttMs = turns.reduce((sum, t) => sum + t.sttLatencyMs, 0) / turns.length;
  const avgLlmMs = turns.reduce((sum, t) => sum + t.llmLatencyMs, 0) / turns.length;
  const avgLlmTtftMs = turns.reduce((sum, t) => sum + t.llmTtftMs, 0) / turns.length;
  const avgTtsMs = turns.reduce((sum, t) => sum + t.ttsLatencyMs, 0) / turns.length;

  const avgConfidence = turns.reduce((sum, t) => sum + t.transcriptConfidence, 0) / turns.length;
  const avgGapMs = turns.reduce((sum, t) => sum + t.gapFromPrevMs, 0) / turns.length;

  const totalOverlapMs = turns.reduce((sum, t) => sum + t.overlapWithPrevMs, 0);
  const overlapCount = turns.filter(t => t.overlapWithPrevMs > 0).length;
  const interruptionCount = turns.filter(t => t.wasInterruption).length;

  const totalSpeechMs = turns.reduce((sum, t) => sum + t.speechDurationMs, 0);

  const lastTurn = turns[turns.length - 1];
  const totalDurationMs = lastTurn.playbackEndMs || lastTurn.vadEndMs || 0;
  const totalSilenceMs = totalDurationMs - totalSpeechMs;

  return {
    avgResponseMs: Math.round(avgResponseMs),
    p50ResponseMs: responseTimes[p50Index] || 0,
    p95ResponseMs: responseTimes[p95Index] || 0,
    maxResponseMs: Math.max(...responseTimes, 0),
    minResponseMs: Math.min(...responseTimes, Infinity) === Infinity ? 0 : Math.min(...responseTimes),
    avgSttMs: Math.round(avgSttMs),
    avgLlmMs: Math.round(avgLlmMs),
    avgLlmTtftMs: Math.round(avgLlmTtftMs),
    avgTtsMs: Math.round(avgTtsMs),
    totalTurns: turns.length,
    callerTurns: turns.filter(t => t.speaker === "caller").length,
    agentTurns: turns.filter(t => t.speaker === "agent").length,
    totalOverlapMs: Math.round(totalOverlapMs),
    overlapCount,
    interruptionCount,
    avgGapMs: Math.round(avgGapMs),
    avgTranscriptConfidence: Math.round(avgConfidence * 100) / 100,
    totalDurationMs: Math.round(totalDurationMs),
    totalSpeechMs: Math.round(totalSpeechMs),
    totalSilenceMs: Math.round(totalSilenceMs),
  };
}
```

---

### Task 4: Create LLM Judge Prompts (Turkish)

**New file:** `src/lib/evaluation/llm-judge-prompts.ts`

```typescript
/**
 * LLM Judge prompts for Voila Score dimensions.
 *
 * All prompts are in Turkish since we're evaluating Turkish conversations.
 * Each prompt asks the LLM to rate on a 0-10 scale.
 */

export const VOILA_JUDGE_PROMPTS = {
  /**
   * Task Success (30% weight)
   *
   * Rate how well the agent achieved the caller's goal.
   */
  taskSuccess: `
Görev Değerlendirmesi

Aşağıdaki konuşmayı inceleyin ve temsilcinin arayanın hedefini ne kadar iyi gerçekleştirdiğini 0-10 arası puanlayın.

Puanlama Kriterleri:
- 10: Hedef mükemmel şekilde gerçekleştirildi, mükemmel hizmet
- 9: Hedef tamamen gerçekleştirildi, çok iyi hizmet
- 8: Hedef gerçekleştirildi, iyi hizmet
- 7: Hedef gerçekleştirildi, küçük eksiklikler var
- 6: Hedef büyük ölçüde gerçekleştirildi
- 5: Hedef kısmen gerçekleştirildi
- 4: Hedef kısmen gerçekleştirildi ama sorunlar var
- 3: Hedef çoğunlukla başarısız
- 2: Hedef büyük ölçüde başarısız
- 1: Neredeyse tamamen başarısız
- 0: Tamamen başarısız

Arayanın Hedefi:
{goal}

Konuşma:
{transcript}

Sadece 0-10 arası bir sayı döndürün. Başka bir şey yazmayın.
`,

  /**
   * Error Recovery (10% weight)
   *
   * Rate how well the agent handled misunderstandings.
   */
  errorRecovery: `
Hata Yönetimi Değerlendirmesi

Aşağıdaki konuşmayı inceleyin ve temsilcinin yanlış anlamaları veya hataları ne kadar iyi ele aldığını 0-10 arası puanlayın.

Puanlama Kriterleri:
- 10: Hatalar zarif bir şekilde çözüldü, mükemmel toparlanma
- 9: Hatalar çok iyi şekilde ele alındı
- 8: Hatalar iyi şekilde ele alındı
- 7: İyi toparlanma, küçük aksaklıklar
- 6: Kabul edilebilir toparlanma
- 5: Sonunda toparlandı ama garip
- 4: Zayıf toparlanma, konuşma etkilendi
- 3: Kötü toparlanma, konuşma raydan çıktı
- 2: Çok kötü toparlanma
- 1: Neredeyse hiç toparlanma yok
- 0: Toparlanma yok, tam karmaşa
(Eğer konuşmada hata yoksa, 10 puan verin)

Konuşma:
{transcript}

Sadece 0-10 arası bir sayı döndürün.
`,

  /**
   * Language Quality (10% weight)
   *
   * Rate the Turkish language quality.
   */
  languageQuality: `
Türkçe Dil Kalitesi Değerlendirmesi

Aşağıdaki konuşmadaki temsilcinin Türkçe dil kalitesini 0-10 arası puanlayın.

Puanlama Kriterleri:
- 10: Mükemmel Türkçe, doğal ve akıcı
- 9: Çok iyi Türkçe, neredeyse mükemmel
- 8: İyi Türkçe, küçük hatalar
- 7: İyi Türkçe, bazı doğal olmayan ifadeler
- 6: Kabul edilebilir Türkçe
- 5: Anlaşılır ama doğal değil
- 4: Zayıf Türkçe, anlaşılması zor
- 3: Kötü Türkçe, ciddi hatalar
- 2: Çok kötü Türkçe
- 1: Neredeyse anlaşılmaz
- 0: Türkçe değil veya tamamen anlaşılmaz

Konuşma:
{transcript}

Sadece 0-10 arası bir sayı döndürün.
`,

  /**
   * Empathy/Tone (10% weight)
   *
   * Rate the agent's emotional intelligence.
   */
  empathy: `
Empati ve Ton Değerlendirmesi

Aşağıdaki konuşmadaki temsilcinin duygusal zekasını ve tonunu 0-10 arası puanlayın.

Puanlama Kriterleri:
- 10: Mükemmel empati, baştan sona uygun ton
- 9: Çok iyi duygusal farkındalık
- 8: İyi empati ve ton
- 7: İyi duygusal farkındalık, küçük eksiklikler
- 6: Yeterli empati
- 5: Kabul edilebilir ama daha sıcak olabilirdi
- 4: Zayıf empati, soğuk ton
- 3: Kötü ton, uygunsuz tepkiler
- 2: Çok kötü ton
- 1: Soğuk veya uygunsuz
- 0: Kaba veya saldırgan

Konuşma:
{transcript}

Sadece 0-10 arası bir sayı döndürün.
`,
};

/**
 * Run LLM judge evaluation for all dimensions.
 */
export async function runLLMJudge(
  transcript: string,
  goal: string,
  llmClient: any  // Your LLM client
): Promise<LLMJudgeScores> {
  const results = await Promise.all([
    evaluateDimension(llmClient, VOILA_JUDGE_PROMPTS.taskSuccess, { transcript, goal }),
    evaluateDimension(llmClient, VOILA_JUDGE_PROMPTS.errorRecovery, { transcript }),
    evaluateDimension(llmClient, VOILA_JUDGE_PROMPTS.languageQuality, { transcript }),
    evaluateDimension(llmClient, VOILA_JUDGE_PROMPTS.empathy, { transcript }),
  ]);

  return {
    taskSuccess: results[0],
    errorRecovery: results[1],
    languageQuality: results[2],
    empathy: results[3],
  };
}

async function evaluateDimension(
  llmClient: any,
  promptTemplate: string,
  variables: Record<string, string>
): Promise<number> {
  let prompt = promptTemplate;
  for (const [key, value] of Object.entries(variables)) {
    prompt = prompt.replace(`{${key}}`, value);
  }

  const response = await llmClient.chat({
    messages: [{ role: "user", content: prompt }],
    max_tokens: 10,
  });

  // Parse the number from response
  const match = response.content.match(/\d+/);
  if (match) {
    const score = parseInt(match[0], 10);
    return Math.min(10, Math.max(0, score));
  }

  return 5; // Default if parsing fails
}
```

---

## P3 After Backend is Working (P1 & P2 done)

### Task 5: Build UI Components

**Score Display Component:**

**New file:** `src/components/score/voila-score-badge.tsx`

```tsx
import { cn } from "@/lib/utils";

interface VoilaScoreBadgeProps {
  score: number;
  grade: string;
  size?: "sm" | "md" | "lg";
}

const gradeColors: Record<string, string> = {
  "A+": "bg-green-500",
  "A": "bg-green-400",
  "B": "bg-blue-500",
  "C": "bg-yellow-500",
  "D": "bg-orange-500",
  "F": "bg-red-500",
};

export function VoilaScoreBadge({ score, grade, size = "md" }: VoilaScoreBadgeProps) {
  const sizeClasses = {
    sm: "text-2xl",
    md: "text-5xl",
    lg: "text-7xl",
  };

  const gradeSizeClasses = {
    sm: "text-lg px-2 py-1",
    md: "text-2xl px-4 py-2",
    lg: "text-4xl px-6 py-3",
  };

  return (
    <div className="flex items-center gap-4 p-6 rounded-xl bg-card border">
      <div className={cn("font-bold", sizeClasses[size])}>
        {score}
      </div>
      <div className={cn(
        "rounded-lg text-white font-bold",
        gradeSizeClasses[size],
        gradeColors[grade] || "bg-gray-500"
      )}>
        {grade}
      </div>
    </div>
  );
}
```

**Dimension Bars Component:**

**New file:** `src/components/score/dimension-bars.tsx`

```tsx
import { Progress } from "@/components/ui/progress";

interface DimensionBarsProps {
  dimensions: {
    speed: number;
    understanding: number;
    naturalness: number;
    taskSuccess: number;
    errorRecovery: number;
    languageQuality: number;
    empathy: number;
  };
}

const dimensionMeta = [
  { key: "speed", label: "Speed", weight: "10%" },
  { key: "understanding", label: "Understanding", weight: "15%" },
  { key: "naturalness", label: "Naturalness", weight: "15%" },
  { key: "taskSuccess", label: "Task Success", weight: "30%" },
  { key: "errorRecovery", label: "Error Recovery", weight: "10%" },
  { key: "languageQuality", label: "Language", weight: "10%" },
  { key: "empathy", label: "Empathy", weight: "10%" },
];

export function DimensionBars({ dimensions }: DimensionBarsProps) {
  return (
    <div className="space-y-3">
      {dimensionMeta.map((item) => {
        const value = dimensions[item.key as keyof typeof dimensions];
        return (
          <div key={item.key} className="flex items-center gap-4">
            <span className="w-32 text-sm text-muted-foreground">
              {item.label}
              <span className="text-xs ml-1">({item.weight})</span>
            </span>
            <Progress value={value} className="flex-1" />
            <span className="w-12 text-sm text-right font-mono">
              {Math.round(value)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
```

**Latency Card Component:**

**New file:** `src/components/telemetry/latency-card.tsx`

```tsx
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface LatencyCardProps {
  avgMs: number;
  p50Ms: number;
  p95Ms: number;
  maxMs: number;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center">
      <div className="text-2xl font-bold font-mono">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

export function LatencyCard({ avgMs, p50Ms, p95Ms, maxMs }: LatencyCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Response Latency</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-4 gap-4">
          <Stat label="Average" value={`${avgMs}ms`} />
          <Stat label="P50" value={`${p50Ms}ms`} />
          <Stat label="P95" value={`${p95Ms}ms`} />
          <Stat label="Max" value={`${maxMs}ms`} />
        </div>
      </CardContent>
    </Card>
  );
}
```

**Timeline Visualization Component:**

**New file:** `src/components/telemetry/timeline-visualization.tsx`

```tsx
import { cn } from "@/lib/utils";
import { TurnTelemetry } from "@/db/schema/voice-telemetry";

interface TimelineProps {
  turns: TurnTelemetry[];
  totalDurationMs: number;
}

export function Timeline({ turns, totalDurationMs }: TimelineProps) {
  if (totalDurationMs === 0) return null;

  return (
    <div className="space-y-2">
      <div className="text-sm text-muted-foreground">Conversation Timeline</div>
      <div className="relative h-16 bg-muted rounded-lg overflow-hidden">
        {turns.map((turn, i) => {
          const left = (turn.vadStartMs / totalDurationMs) * 100;
          const width = (turn.speechDurationMs / totalDurationMs) * 100;

          return (
            <div
              key={i}
              className={cn(
                "absolute h-full opacity-80 hover:opacity-100 transition-opacity",
                turn.speaker === "caller" ? "bg-blue-500" : "bg-green-500"
              )}
              style={{
                left: `${left}%`,
                width: `${Math.max(width, 0.5)}%`,
              }}
              title={`${turn.speaker}: ${turn.transcript?.slice(0, 50)}...`}
            />
          );
        })}
      </div>
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>0s</span>
        <span>{Math.round(totalDurationMs / 1000)}s</span>
      </div>
      <div className="flex gap-4 text-xs">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 bg-blue-500 rounded" />
          <span>Caller</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 bg-green-500 rounded" />
          <span>Agent</span>
        </div>
      </div>
    </div>
  );
}
```

---

### Task 6: Session Detail Page Integration

**File:** `src/app/(dashboard)/sessions/[sessionId]/page.tsx`

Add telemetry and score display to the existing session detail page:

```tsx
import { VoilaScoreBadge } from "@/components/score/voila-score-badge";
import { DimensionBars } from "@/components/score/dimension-bars";
import { LatencyCard } from "@/components/telemetry/latency-card";
import { Timeline } from "@/components/telemetry/timeline-visualization";

// In your page component, fetch telemetry:
const telemetry = await fetch(`/api/realtime/telemetry?sessionId=${sessionId}`).then(r => r.json());

// Add to your JSX:
{telemetry.sessionTelemetry && (
  <div className="space-y-6">
    <div className="grid md:grid-cols-2 gap-6">
      <VoilaScoreBadge
        score={voilaScore.totalScore}
        grade={voilaScore.grade}
      />
      <DimensionBars dimensions={voilaScore.dimensions} />
    </div>

    <LatencyCard
      avgMs={telemetry.sessionTelemetry.avgResponseMs}
      p50Ms={telemetry.sessionTelemetry.p50ResponseMs}
      p95Ms={telemetry.sessionTelemetry.p95ResponseMs}
      maxMs={telemetry.sessionTelemetry.maxResponseMs}
    />

    <Timeline
      turns={telemetry.turnTelemetry}
      totalDurationMs={telemetry.sessionTelemetry.totalDurationMs}
    />
  </div>
)}
```

---

### Task 7: Documentation

**New file:** `docs/voila-benchmark.md`

```markdown
# Voila Benchmark

A standardized way to evaluate voice AI agents.

## Voila Score

A single number (0-100) combining 7 dimensions of voice AI quality.

### Dimensions

| # | Dimension | Weight | Type | What It Measures |
|---|-----------|--------|------|------------------|
| 1 | Speed | 10% | Auto | Response latency |
| 2 | Understanding | 15% | Auto | STT confidence |
| 3 | Naturalness | 15% | Auto | Turn-taking quality |
| 4 | Task Success | 30% | LLM | Goal completion |
| 5 | Error Recovery | 10% | LLM | Confusion handling |
| 6 | Language Quality | 10% | LLM | Turkish fluency |
| 7 | Empathy/Tone | 10% | LLM | Emotional appropriateness |

### Grading Scale

| Score | Grade | Meaning |
|-------|-------|---------|
| 90-100 | A+ | Exceptional - production ready |
| 80-89 | A | Excellent - minor improvements |
| 70-79 | B | Good - needs some work |
| 60-69 | C | Acceptable - noticeable issues |
| 50-59 | D | Below average - significant problems |
| 0-49 | F | Failing - major issues |

## API

### Submit Telemetry

\`\`\`bash
POST /api/realtime/telemetry
{
  "sessionId": "xxx",
  "turnTelemetry": { ... }
}
\`\`\`

### Get Telemetry

\`\`\`bash
GET /api/realtime/telemetry?sessionId=xxx
\`\`\`
```

**P3 PUSH Order:**
1. Telemetry schema + API (CRITICAL - P1 needs this)
2. Voila Score logic + LLM prompts
3. UI components + session page
4. Documentation

---

# Progress Tracking

## Phase 1: Core Work (All Parallel)
- [ ] P1: Audio sample rate fix tested locally
- [ ] P1: Silence threshold aligned (15 -> 25)
- [ ] P1: VAD + TurnManager tested locally
- [ ] P2: Worker patterns tested locally
- [ ] P3: Telemetry API tested locally
- [ ] P3: Voila Score logic tested

## Phase 2: Checkpoints
- [ ] **CHECKPOINT 1:** P3 pushed Telemetry API -> P1 unblocked
- [ ] **CHECKPOINT 2:** P1 pushed Audio/VAD/TurnManager -> conversations testable
- [ ] **CHECKPOINT 3:** P2 pushed Worker Patterns -> dispatch buildable

## Phase 3: Integration
- [ ] **CHECKPOINT 4:** P2 pushed Dispatch + Session Manager -> full flow works
- [ ] **CHECKPOINT 5:** P3 pushed Voila Score + UI -> demo ready
- [ ] **CHECKPOINT 6:** P2 deployed to Fly.io -> production ready

## Final Verification
- [ ] Startup time < 3 seconds
- [ ] No overlapping speech
- [ ] Saved audio plays correctly (not high-pitched/fast)
- [ ] Telemetry data flows to UI
- [ ] Voila Score calculates correctly
- [ ] UI displays all metrics

---

# Git Workflow

```
main
+-- feat/p1-audio-vad-turnmanager    (P1 core work)
+-- feat/p2-worker-pattern           (P2 core work)
+-- feat/p3-telemetry-voila-score    (P3 core work - PUSH FIRST)
+-- feat/p1-telemetry-reporting      (P1 after P3)
+-- feat/p2-dispatch                 (P2 after workers work)
+-- feat/p3-ui                       (P3 after all backend works)
```

## Communication Protocol

When pushing:
```
@team PUSHED: feat/p3-telemetry-voila-score
P1 can now add telemetry reporting to agents
```

When blocked:
```
@P3 BLOCKED: Need telemetry API to test reporting
ETA?
```

---

# Notes

- `agents/shared/` directory does NOT exist yet - support_agent imports from caller_agent directly
- Caller agent imports `silero` (line 37) but doesn't use it - we'll fix this
- All LLM judge prompts are in Turkish for evaluating Turkish conversations
- **Audio save bug:** WAV headers stripped at line 650 loses sample rate; hardcoded 24kHz at lines 445 and cloudinary_upload.py:141 causes wrong playback if TTS uses different rate
- The Voila Score is calculated from telemetry (automatic) + LLM judge (4 dimensions)

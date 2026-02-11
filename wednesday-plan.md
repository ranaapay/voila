# Voila Voice Agent Platform - Wednesday Implementation Plan

## Executive Summary

This document details the complete implementation plan for fixing 4 critical issues in Voila, a Voice AI testing platform being built for a hackathon. The goal is to create "**Voila Benchmark**" - a standardized way to evaluate voice AI agents, similar to how MMLU evaluates LLMs or SWE-bench evaluates coding agents.

### The Vision

Customers bring their voice AI agents. Voila runs automated conversations with various test scenarios (happy path, edge cases, adversarial). Voila collects detailed telemetry and generates a **Voila Score** - a single number representing the agent's overall quality.

### Critical Hackathon Constraint

The hackathon requires using **Freya TTS**, which is:
- **Turkish language only** (outputs Turkish speech)
- **3 voices available**: `alloy`, `zeynep`, `ali`

This means ALL conversations must be in Turkish.

---

## Table of Contents

1. [Problem 1: 30-Second Startup Delay](#problem-1-30-second-startup-delay)
2. [Problem 2: Agents Talk Over Each Other](#problem-2-agents-talk-over-each-other)
3. [Problem 3: High-Pitched Fast Audio](#problem-3-high-pitched-fast-audio)
4. [Problem 4: No Data Collection](#problem-4-no-data-collection)
5. [Implementation Order](#implementation-order)
6. [File-by-File Changes](#file-by-file-changes)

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

**Location:** `agents/support_agent/main.py:286-292`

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

**Location:** `agents/caller_agent/main.py:341-345`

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
Session Request → Spawn Python → Import Libraries → Connect to Room → Start Conversation
                  ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
                  This takes 15-30 seconds
```

**Proposed (Worker Pool):**
```
App Startup → Start N Workers → Workers Register with LiveKit
                                Workers sit idle, ready to go

Session Request → LiveKit Dispatches to Available Worker → Worker Already Connected → Start Conversation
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

### Implementation Details

#### Step 1: Modify Caller Agent for Worker Pattern

**File:** `agents/caller_agent/main.py`

**Current structure (lines 672-698):**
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

**New structure:**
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

    # Set up audio source for our speech
    audio_source = rtc.AudioSource(sample_rate=24000, num_channels=1)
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

#### Step 2: Modify Session Manager to Dispatch Instead of Spawn

**File:** `src/lib/realtime-voice/session-manager.ts`

**Current code (lines 98-169):**
```typescript
// Spawn responder agent
const responderSpawnResult = await spawnSupportAgent({
  sessionId,
  roomName,
  agentToken,
});

if (!responderSpawnResult.spawned) {
  // Handle error...
}

// Wait for responder to connect
await new Promise((resolve) => setTimeout(resolve, 1000));

// Spawn caller agent
const callerSpawnResult = await spawnCallerAgent({
  sessionId,
  roomName,
  callerToken,
});
```

**New code:**
```typescript
import { dispatchAgentToRoom } from "@/lib/livekit/dispatch";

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

// No need to wait - workers connect in parallel
```

#### Step 3: Create Dispatch Helper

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

#### Step 4: Deploy Workers

**For local development:**
```bash
# Terminal 1: Start caller worker
cd agents/caller_agent
python main.py

# Terminal 2: Start responder worker
cd agents/support_agent
python main.py
```

**For production (Fly.io):**

**New file:** `agents/caller_agent/Dockerfile`
```dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install dependencies first (cached layer)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy agent code
COPY . .

# Run as long-lived worker
CMD ["python", "main.py"]
```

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

**Deploy:**
```bash
cd agents/caller_agent
fly launch --name voila-caller-worker
fly secrets set GROQ_API_KEY=xxx DEEPGRAM_API_KEY=xxx FAL_AI_API_KEY=xxx LIVEKIT_API_KEY=xxx LIVEKIT_API_SECRET=xxx
fly deploy
```

### Expected Results

| Metric | Before | After |
|--------|--------|-------|
| Time to first speech | 20-30 seconds | <2 seconds |
| Concurrent capacity | ~10 sessions | 50+ sessions |
| Resource usage | O(n) processes | O(1) worker pool |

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

**Responder Agent** (`agents/support_agent/main.py:236`):
```python
SILENCE_THRESHOLD = 75  # ~1.5 seconds of silence
```

This means:
- Caller thinks responder has stopped after 300ms of silence
- Responder thinks caller has stopped after 1500ms of silence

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

### The Solution: Silero VAD + Turn State Machine

#### What is Silero VAD?

Silero VAD is a neural network-based Voice Activity Detector. Unlike energy-based detection:
- Trained on real speech data
- Distinguishes speech from noise
- Works across languages and accents
- Handles pauses within sentences

The code already imports it but doesn't use it:
```python
from livekit.plugins import deepgram, silero  # Line 37 in caller_agent
```

#### Implementation Details

##### Step 1: Initialize Silero VAD

**File:** `agents/caller_agent/main.py`

Add after imports (~line 45):
```python
from livekit.plugins.silero import VAD as SileroVAD, VADEventType

# Load VAD model once at module level
# This is slow (~2s) but only happens once when worker starts
_silero_vad = None

def get_vad():
    global _silero_vad
    if _silero_vad is None:
        _silero_vad = SileroVAD.load()
    return _silero_vad
```

##### Step 2: Replace Energy-Based Detection

**File:** `agents/caller_agent/main.py`

Replace the audio processing loop (lines 367-426):

```python
# OLD CODE:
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

# NEW CODE:
vad = get_vad()
vad_stream = vad.stream()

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

        elif vad_event.type == VADEventType.END_OF_SPEECH:
            # VAD detected speech ending
            speech_duration = time.time() - speech_start_time
            print(f"[CallerAgent] VAD: Speech ended ({speech_duration:.1f}s)")
            is_agent_speaking = False

            # Only process if speech was long enough (filter clicks/noise)
            if speech_duration >= 0.3:  # Minimum 300ms
                # Process the complete utterance
                agent.latency_tracker.mark("vad_end")
                agent_text = await transcribe_audio(audio_buffer, config)

                if agent_text:
                    # ... handle response

    # Buffer audio during speech
    if is_agent_speaking:
        audio_buffer.append(frame)
```

##### Step 3: Create Turn Manager

**New file:** `agents/shared/__init__.py`
```python
# Empty file to make this a Python package
```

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
        """Get turn-taking metrics."""
        return {
            "overlapCount": self.overlap_count,
            "totalOverlapMs": self.total_overlap_ms,
        }
```

##### Step 4: Integrate Turn Manager into Agents

**File:** `agents/caller_agent/main.py`

Add to CallerAgent class:
```python
from shared.turn_manager import TurnManager

class CallerAgent:
    def __init__(self, session_id: str, scenario: Scenario, config: Config):
        # ... existing init code ...

        # Add turn manager
        self.turn_manager = TurnManager(
            role="caller",
            min_silence_ms=500,  # Wait 500ms after agent stops
        )
```

Update conversation loop to use turn manager:
```python
# When VAD detects speech events:
if vad_event.type == VADEventType.START_OF_SPEECH:
    agent.turn_manager.on_speech_start(speaker="agent")

elif vad_event.type == VADEventType.END_OF_SPEECH:
    agent.turn_manager.on_speech_end(speaker="agent")

    # Wait for our turn (respects silence period)
    if await agent.turn_manager.wait_for_turn(timeout=30.0):
        # Generate and speak response
        agent.turn_manager.start_speaking()
        response = await agent.generate_response(agent_text)
        await speak(agent, audio_source, response)
        agent.turn_manager.stop_speaking()
```

### Expected Results

| Metric | Before | After |
|--------|--------|-------|
| Overlapping speech | Frequent | Rare (<5%) |
| False end-of-turn | Common | <10% |
| Silence between turns | Inconsistent | Consistent 500ms |

---

## Problem 3: High-Pitched Fast Audio

### What's Happening

The audio sounds like chipmunks - high pitched and speaking way too fast. This makes the demo unusable.

### Root Cause: Sample Rate Mismatch

**The Bug:**

| Component | Sample Rate | Notes |
|-----------|-------------|-------|
| Freya TTS output | 24000 Hz | Correct |
| Caller publishes audio | 24000 Hz | Correct |
| Responder publishes audio | 24000 Hz | Correct |
| **Responder interprets incoming audio** | **48000 Hz** | **BUG!** |

When audio recorded at 24000 Hz is interpreted as 48000 Hz:
- Playback is 2x faster (48000/24000 = 2)
- Pitch is 1 octave higher (frequency doubled)

**Evidence in code:**

`agents/support_agent/main.py:63`:
```python
async def transcribe(self, audio_data: bytes, sample_rate: int = 48000) -> str:
#                                                              ^^^^^
#                                                              BUG: Should be 24000
```

`agents/support_agent/main.py:363`:
```python
sample_rate = getattr(first_frame, 'sample_rate', 48000)
#                                                 ^^^^^
#                                                 BUG: Default should be 24000
```

### The Fix

**File:** `agents/support_agent/main.py`

Line 63 - Change function signature:
```python
# BEFORE:
async def transcribe(self, audio_data: bytes, sample_rate: int = 48000) -> str:

# AFTER:
async def transcribe(self, audio_data: bytes, sample_rate: int = 24000) -> str:
```

Line 363 - Change default:
```python
# BEFORE:
sample_rate = getattr(first_frame, 'sample_rate', 48000)

# AFTER:
sample_rate = getattr(first_frame, 'sample_rate', 24000)
```

### Additional: Create Constants File

To prevent this bug from happening again, centralize audio constants:

**New file:** `agents/shared/constants.py`
```python
"""
Shared constants for Voila voice agents.

All audio in the system uses these standardized settings.
"""

# Audio format
SAMPLE_RATE = 24000      # Hz - matches Freya TTS output
CHANNELS = 1             # Mono
SAMPLE_WIDTH = 2         # 16-bit (2 bytes per sample)

# Frame settings
FRAME_DURATION_MS = 20   # 20ms per frame
SAMPLES_PER_FRAME = SAMPLE_RATE * FRAME_DURATION_MS // 1000  # 480 samples

# Derived
BYTES_PER_FRAME = SAMPLES_PER_FRAME * SAMPLE_WIDTH * CHANNELS  # 960 bytes
```

Update both agents to import from this:
```python
from shared.constants import SAMPLE_RATE, SAMPLES_PER_FRAME

audio_source = rtc.AudioSource(sample_rate=SAMPLE_RATE, num_channels=1)
```

### Expected Results

| Metric | Before | After |
|--------|--------|-------|
| Audio pitch | 1 octave too high | Normal |
| Audio speed | 2x too fast | Normal |
| Transcription accuracy | Poor | Normal |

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

### Implementation

#### Step 1: Create Telemetry Schema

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
  transcriptConfidence: number;      // Deepgram confidence (0-1)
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

#### Step 2: Create Telemetry API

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

#### Step 3: Enhanced LatencyTracker in Python

See the detailed LatencyTracker implementation in the previous plan section - it's quite long but handles all the timestamp tracking and API reporting.

### Expected Results

After implementation, each conversation will have:
- Per-turn latency breakdown (STT: 150ms, LLM: 800ms, TTS: 200ms, Total: 1150ms)
- Overlap/gap statistics
- Confidence scores
- Full timeline for visualization

---

## Implementation Order

```
Day 1 (Morning): Phase 1 - Quick Wins
├── Fix sample rate (30 min)
├── Switch to Turkish (2 hours)
└── Test: Record conversation, verify audio quality + Turkish

Day 1 (Afternoon): Phase 2 - Turn-Taking
├── Implement Silero VAD (2 hours)
├── Create TurnManager (2 hours)
└── Test: Watch conversation, verify no overlaps

Day 2-3: Phase 3 - Startup Time
├── Convert agents to worker pattern (1 day)
├── Update session manager for dispatch (4 hours)
├── Deploy to Fly.io (4 hours)
└── Test: Measure startup time (<3s target)

Day 4: Phase 4 - Telemetry
├── Create database schema (1 hour)
├── Create API endpoint (1 hour)
├── Enhance LatencyTracker (3 hours)
├── Test: Verify data in database
└── (Optional) Create basic dashboard view
```

---

## File-by-File Change Summary

| File | Phase | Changes |
|------|-------|---------|
| `agents/support_agent/main.py` | 1,2 | Fix sample rate, Turkish, Silero VAD |
| `agents/caller_agent/main.py` | 1,2,3,4 | Turkish, Silero VAD, Worker pattern, Telemetry |
| `agents/caller_agent/persona_handler.py` | 1 | Turkish system prompt |
| `agents/caller_agent/tts_falai.py` | 1 | Voice selection |
| `agents/shared/__init__.py` | 2 | New file (package init) |
| `agents/shared/constants.py` | 3 | New file (audio constants) |
| `agents/shared/turn_manager.py` | 2 | New file |
| `agents/caller_agent/Dockerfile` | 3 | New file |
| `agents/caller_agent/fly.toml` | 3 | New file |
| `src/lib/realtime-voice/session-manager.ts` | 3 | Dispatch instead of spawn |
| `src/lib/livekit/dispatch.ts` | 3 | New file |
| `src/db/schema/voice-telemetry.ts` | 4 | New file |
| `src/app/api/realtime/telemetry/route.ts` | 4 | New file |
| `src/lib/scenario-generation/generation-prompt.ts` | 1 | Turkish generation |

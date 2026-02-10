# LiveKit Voice Conversation Implementation - Analysis & Task List

> **Document Date:** February 9, 2026
> **Status:** Implementation Required
> **Priority:** P0 - Critical Issues Blocking Voice Conversations

## Executive Summary

The LiveKit voice conversation implementation has a **sound architecture** but suffers from **critical synchronization issues** that prevent conversations from starting. The two main problems are:

1. **Caller agent is never spawned** - The spawner exists but isn't called
2. **Race conditions** - Agents don't wait for each other to be ready

**Good News:** These are fixable without major architectural changes.

---

## Important Architecture Clarification

**Voila does NOT create or manage LiveKit agents.** Instead:

1. **User's Responsibility:**
   - User runs their own LiveKit agent (could be the provided `voila_agent` or a custom agent)
   - Agent registers with LiveKit Cloud under an `agentName` (e.g., "voila_agent")
   - Agent listens for dispatch events from LiveKit Cloud

2. **Voila's Responsibility:**
   - Creates LiveKit rooms
   - Dispatches to user's agent by name (sends dispatch request to LiveKit Cloud)
   - Spawns caller_agent (simulated user) to join the room
   - Records conversation transcript
   - Evaluates conversation quality

3. **What Happens:**
   ```
   User → Runs agent → Agent registers with LiveKit
                              ↓
   Voila → Creates room → Sends dispatch (agentName)
                              ↓
   LiveKit Cloud → Routes dispatch to registered agent
                              ↓
   Agent → Receives dispatch → Joins room
   Voila → Spawns caller → Joins room
                              ↓
   Conversation happens in LiveKit room
   ```

**The provided `agents/voila_agent/` is an example agent users can run, not a managed service.**

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [What's Working Well](#whats-working-well)
3. [Critical Issues](#critical-issues)
4. [Recommendations](#recommendations)
5. [Task List](#task-list)
6. [Verification Plan](#verification-plan)

---

## Architecture Overview

### System Components

```
┌─────────────────────────────────────────────────────────────────┐
│                  VOILA LIVEKIT ARCHITECTURE                     │
└─────────────────────────────────────────────────────────────────┘

   Frontend           Backend (Next.js)         LiveKit Cloud          User's Agent
   ────────           ─────────────────         ─────────────         ──────────────
      │
      │ POST /api/realtime/sessions/create
      ▼
┌──────────────┐
│ Session Mgr  │──────▶ 1. Create LiveKit Room
│              │        2. Generate tokens
│              │        3. Dispatch to user's agent (by agentName)
│              │        4. Spawn caller_agent (Python process)
└──────────────┘
                              │
                              │ Dispatch by name
                              ▼
                    ┌──────────────────┐
                    │  LiveKit Cloud   │──▶ Routes dispatch to
                    │  Dispatch System │     registered agent
                    └──────────────────┘
                              │
                    ┌─────────┴──────────┐
                    │                    │
                    ▼                    ▼
          ┌──────────────────┐  ┌──────────────────┐
          │  User's Agent    │  │  caller_agent    │
          │  (agentName)     │  │  (Python Process)│
          │                  │  │                  │
          │ • Pre-registered │  │ • Spawned by     │
          │   with LiveKit   │  │   Next.js server │
          │ • User manages   │  │ • Simulates user │
          │ • Receives       │  │ • Manual audio   │
          │   dispatch       │  │   handling       │
          │ • Could be       │  │ • Groq LLM       │
          │   voila_agent or │  │ • fal.ai TTS     │
          │   custom agent   │  │ • Deepgram STT   │
          └──────────────────┘  └──────────────────┘
                    │                    │
                    └─────────┬──────────┘
                              ▼
                    ┌──────────────────┐
                    │  LiveKit Room    │
                    │  Real-time Audio │
                    └──────────────────┘
```

**Key Point:** Voila does NOT create or manage the LiveKit agent. The user:
1. Runs their own LiveKit agent (could be `voila_agent` or any custom agent)
2. Registers it with LiveKit Cloud under an `agentName`
3. Specifies this `agentName` when creating a test run in Voila
4. Voila dispatches to that agent by name

### Conversation Flow (Expected)

```
1. Session Creation
   User → Starts their LiveKit agent (e.g., python agents/voila_agent/main.py dev)
   Agent → Registers with LiveKit Cloud under agentName (e.g., "voila_agent")

   Frontend → POST /api/realtime/sessions/create
            → Body includes testRunId (which has livekitAgentName)

   Backend → Create LiveKit Room
   Backend → Dispatch to user's agent by name (agentName from test run config)
   Backend → Spawn caller_agent (Python subprocess)

   User's Agent → Receives dispatch, joins room
   Caller Agent → Joins room

2. Conversation Loop
   Caller Agent:
     └─▶ Speaks (via fal.ai TTS)
         └─▶ Audio published to LiveKit Room
             └─▶ Voila Agent hears audio

   Voila Agent:
     └─▶ VoiceAssistant pipeline:
         ├─▶ STT (Deepgram): Audio → Text
         ├─▶ LLM (OpenAI/Groq): Text → Response
         └─▶ TTS (OpenAI): Response → Audio
             └─▶ Audio published to LiveKit Room
                 └─▶ Caller Agent hears audio

   Caller Agent:
     └─▶ Hears agent audio
         ├─▶ STT (Deepgram): Audio → Text
         ├─▶ LLM (Groq): Text → Response
         └─▶ TTS (fal.ai): Response → Audio
             └─▶ Loop continues...

3. Transcript Recording
   Both agents report turns via:
   POST /api/realtime/agent/transcript
   {
     sessionId: string,
     role: "caller" | "agent",
     content: string
   }

4. Session End
   └─▶ Fetch live transcript from database
   └─▶ Create conversation record (source: "livekit")
   └─▶ Run evaluation (content metrics only)
   └─▶ Save results
```

---

## What's Working Well

### ✅ Architecture Design

1. **Two-agent design** - Correct approach for simulating realistic conversations
2. **LiveKit Cloud dispatch** - Proper usage of LiveKit's agent system
3. **Local Python spawn** - Appropriate for testing scenarios
4. **Separation of concerns** - Clean separation between simulation and evaluation

### ✅ LiveKit Integration

**File:** `src/lib/livekit/client.ts`
- ✓ Proper use of `RoomServiceClient` for room management
- ✓ Correct token generation with appropriate grants
- ✓ Access control via participant identity prefixes

**File:** `src/lib/livekit/room-manager.ts`
- ✓ Room creation with proper options
- ✓ Agent dispatch to LiveKit Cloud
- ✓ Token generation for both agents

### ✅ Session Management

**File:** `src/lib/realtime-voice/session-manager.ts`
- ✓ Database-backed session tracking (`livekitSessions` table)
- ✓ State machine: `pending → connecting → active → ended/failed`
- ✓ Proper cleanup (`stopEgress`, `deleteRoom`)
- ✓ Idempotent conversation creation

### ✅ Voice Pipeline (User's Agent)

**Note:** The `agents/voila_agent/` directory contains an **example** LiveKit agent that users can run. Users may also use their own custom agents.

**File:** `agents/voila_agent/main.py` (Example Agent)
- ✓ Uses LiveKit's `VoiceAssistant` class (best practice)
- ✓ Proper event hooks (`user_speech_committed`, `agent_speech_committed`)
- ✓ Fetches agent config from Voila API
- ✓ Reports transcript back to backend
- ✓ Supports multiple LLM providers (OpenAI, Groq)
- ✓ Registers with LiveKit Cloud when run (`python main.py dev`)
- ✓ Responds to dispatches from Voila

### ✅ Caller Agent Implementation

**File:** `agents/caller_agent/main.py`
- ✓ Manual audio handling (appropriate for simulated caller)
- ✓ Latency tracking for performance monitoring
- ✓ Energy-based VAD for detecting speech end
- ✓ Proper audio resampling and frame management
- ✓ Fetches scenario from Voila API

### ✅ Post-Conversation Processing

**File:** `src/lib/realtime-voice/processor.ts`
- ✓ Converts live transcript to conversation format
- ✓ Creates conversation record
- ✓ Runs evaluation with content metrics
- ✓ Saves evaluation results

---

## Critical Issues

### 🔴 ISSUE #1: Caller Agent Never Spawned

**Severity:** CRITICAL - Conversations cannot start
**Files Affected:**
- `src/lib/realtime-voice/session-manager.ts`
- `src/lib/realtime-voice/caller-agent-spawner.ts`

**Problem:**

The file `caller-agent-spawner.ts` exists and has a working `spawnCallerAgent()` function, but this function is **never called** anywhere in the codebase.

**Evidence:**

```typescript
// src/lib/realtime-voice/session-manager.ts (line 45-98)
export async function createSession(
  params: CreateSessionParams
): Promise<CreateSessionResult> {
  // ... creates room ...
  // ... dispatches voila_agent ...

  // ❌ MISSING: No call to spawnCallerAgent()

  return {
    sessionId: session.id,
    roomName,
    agentConnectionUrl: url,
    agentToken: token,
    dispatch: dispatchResult,
  };
}
```

The `orchestrator.ts` file also calls `createSession` but doesn't spawn the caller agent:

```typescript
// src/lib/realtime-voice/orchestrator.ts (line 33-59)
export async function startVoiceTest(params: StartVoiceTestParams) {
  // ... validates test run ...

  // Create the session
  const sessionResult = await createSession(params);

  // ❌ MISSING: No caller agent spawn

  return {
    ...sessionResult,
    testRunId: params.testRunId,
    scenarioId: params.scenarioId,
  };
}
```

**Impact:**
- Voila agent joins room and waits
- Caller agent never spawns
- No conversation occurs
- Session times out after 5 minutes

---

### 🔴 ISSUE #2: Race Condition - Initial Message Lost

**Severity:** CRITICAL - First message gets lost
**Files Affected:**
- `agents/caller_agent/main.py`
- `agents/voila_agent/main.py`

**Problem:**

The caller speaks the initial message **before** the voila_agent has subscribed to the audio track.

**Current Flow (BROKEN):**

```
T=0s:  Room created, dispatch sent to user's agent, caller_agent spawned
T=1s:  Caller connects to room, publishes audio track
T=2s:  Caller speaks initial message ❌ (user's agent not ready yet)
T=3s:  User's agent receives dispatch...
T=4s:  User's agent starts connecting to room...
T=5s:  User's agent subscribes to tracks
T=6s:  Initial message already gone!
T=7s:  Both agents waiting for each other...
```

**Evidence from Code:**

```python
# agents/caller_agent/main.py (line 277-296)

await room.local_participant.publish_track(track, options)
print("[CallerAgent] Published audio track")

# Speak initial message immediately (don't wait for agent audio track)
if scenario.initial_message:
    print(f"[CallerAgent] Speaking initial message: {scenario.initial_message}")
    await speak(agent, audio_source, scenario.initial_message)  # ❌ Too early!
    await agent.conv_manager.report_turn("caller", scenario.initial_message)

# Now wait for the agent's audio track
print("[CallerAgent] Waiting for agent's audio response...")
```

**Why This Happens:**

LiveKit is peer-to-peer. When the caller speaks, it's published to the room. But if the voila_agent hasn't subscribed yet, the audio is lost.

**Impact:**
- Initial message never reaches voila_agent
- Voila_agent has nothing to respond to
- Conversation never starts

---

### 🟡 ISSUE #3: User's Agent May Not Wait for Caller Track

**Severity:** MEDIUM - Audio might not flow (User's Responsibility)
**Files Affected:**
- `agents/voila_agent/main.py` (example agent - user-managed)

**Problem:**

The example `voila_agent` uses `auto_subscribe=AutoSubscribe.AUDIO_ONLY` but doesn't verify that it successfully subscribed to the caller's audio track before starting the assistant.

**Evidence:**

```python
# agents/voila_agent/main.py (line 144-175)

await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)
logger.info(f"[VoilaAgent] Connected to room")

# ❌ No check if caller's track is available

# Immediately starts assistant
assistant = voice.VoiceAssistant(...)
assistant.start(ctx.room)
```

**Note:** This is a **user-managed agent**, not part of the Voila platform. Users should update their own agents to wait for track subscription.

**Recommended Fix for Users:**

Add track subscription check before starting VoiceAssistant:

```python
# Wait for participant and their audio track
participant = await ctx.wait_for_participant()
audio_track = None
for pub in participant.track_publications.values():
    if pub.kind == rtc.TrackKind.KIND_AUDIO and pub.subscribed:
        audio_track = pub.track
        break

if audio_track:
    # NOW safe to start assistant
    assistant.start(ctx.room)
```

**Impact:**
- First message from caller might be lost if agent starts too early
- This is the user's responsibility to fix in their agent code
- Not a blocker for Voila platform fixes

---

### 🟡 ISSUE #4: No Conversation End Signal

**Severity:** MEDIUM - Inefficient conversations
**Files Affected:**
- `agents/caller_agent/main.py`
- `agents/caller_agent/persona_handler.py`

**Problem:**

The text-based simulation pipeline has an explicit `[CONVERSATION_END]` marker (see `SIMULATION_PIPELINE.md`), but the voice conversation has **no equivalent mechanism**.

**Comparison:**

**Text Simulation:**
```typescript
// src/lib/simulation/caller-prompt.ts
Instructions:
- When your goal has been achieved or you determine it cannot be achieved,
  end your message with [CONVERSATION_END]
```

**Voice Conversation:**
```python
# agents/caller_agent/main.py
# Only ends on max turns or timeout - no end marker
if agent.conv_manager.should_end:
    print("[CallerAgent] Max turns reached, ending")
    break
```

**Impact:**
- Conversations always run to max turns (inefficient)
- Can't signal "goal achieved, let's end gracefully"
- Wastes tokens and time on unnecessary turns

---

### 🟡 ISSUE #5: No Agent Health Checks

**Severity:** MEDIUM - Sessions marked active prematurely
**Files Affected:**
- `src/lib/realtime-voice/session-manager.ts`
- `src/lib/realtime-voice/orchestrator.ts`

**Problem:**

Sessions are marked as "active" optimistically without verifying that both agents are actually connected and ready.

**Evidence:**

```typescript
// session-manager.ts calls:
await updateSessionStatus(sessionId, "active");

// But there's no check that:
// 1. voila_agent successfully dispatched
// 2. caller_agent successfully spawned
// 3. Both connected to room
// 4. Both subscribed to each other's tracks
```

**Impact:**
- Frontend shows "active" before conversation actually starts
- Hard to debug "stuck" sessions
- No way to know if agents failed to connect

---

### 🟡 ISSUE #6: Caller Process Not Tracked

**Severity:** MEDIUM - Resource leak risk
**Files Affected:**
- `src/lib/realtime-voice/session-manager.ts`
- `src/db/schema/livekit-sessions.ts`

**Problem:**

The `caller-agent-spawner.ts` tracks spawned processes in memory:

```typescript
// src/lib/realtime-voice/caller-agent-spawner.ts (line 24)
const activeProcesses = new Map<string, ChildProcess | string>();
```

But this is in-memory only. If the Next.js server restarts:
- Map is cleared
- Spawned Python processes become orphans
- No way to kill them

**Impact:**
- Zombie Python processes accumulate
- Resource leak over time
- No cleanup on server restart

---

## Recommendations

### Priority Levels

- **P0 (Critical):** Must fix for conversations to work
- **P1 (Important):** Should fix for reliability
- **P2 (Enhancement):** Nice to have for better UX

---

### P0: Critical Fixes

#### Fix #1: Add Caller Agent Spawning

**Goal:** Ensure caller_agent is spawned when session is created

**Files to Modify:**
- `src/lib/realtime-voice/session-manager.ts`

**Changes:**

```typescript
import { spawnCallerAgent } from "./caller-agent-spawner";
import { getCallerToken } from "./session-manager"; // If not already imported

export async function createSession(
  params: CreateSessionParams
): Promise<CreateSessionResult> {
  const sessionId = crypto.randomUUID();
  const roomName = generateRoomName(sessionId);

  // Create the LiveKit room
  const { roomSid } = await createRoom(roomName);

  // ... existing dispatch code ...

  // Generate agent connection credentials
  const { token, url } = await generateAgentCredentials(roomName, params.agentId);

  // ✅ NEW: Generate caller token
  const callerToken = await generateCallerToken(roomName, sessionId);

  // Insert session record
  const [session] = await db
    .insert(livekitSessions)
    .values({
      id: sessionId,
      testRunId: params.testRunId,
      scenarioId: params.scenarioId,
      agentId: params.agentId,
      roomName,
      roomSid,
      status: "pending",
      agentConnectionUrl: url,
      agentToken: token,
      dispatchedAgentName: dispatchResult.agentName,
      dispatchId: dispatchResult.dispatchId,
      dispatchError: dispatchResult.error,
      liveTranscript: [],
      turnCount: 0,
    })
    .returning();

  // ✅ NEW: Spawn caller agent
  console.log(`[SessionManager] Spawning caller agent for session ${sessionId}`);
  const spawnResult = await spawnCallerAgent({
    sessionId,
    roomName,
    callerToken,
  });

  if (!spawnResult.spawned) {
    console.error(`[SessionManager] Failed to spawn caller: ${spawnResult.error}`);

    // Update session with error
    await db
      .update(livekitSessions)
      .set({
        callerAgentSpawned: false,
        callerAgentError: spawnResult.error,
        status: "failed",
        errorMessage: `Caller agent failed to spawn: ${spawnResult.error}`,
      })
      .where(eq(livekitSessions.id, sessionId));
  } else {
    console.log(`[SessionManager] Caller agent spawned: ${spawnResult.processId}`);

    // Update session with process ID
    await db
      .update(livekitSessions)
      .set({
        callerAgentProcessId: spawnResult.processId,
        callerAgentSpawned: true,
      })
      .where(eq(livekitSessions.id, sessionId));
  }

  return {
    sessionId: session.id,
    roomName,
    agentConnectionUrl: url,
    agentToken: token,
    dispatch: dispatchResult,
  };
}
```

---

#### Fix #2: Add Track Subscription Verification (voila_agent)

**Goal:** Ensure voila_agent waits for caller's audio track before starting

**Files to Modify:**
- `agents/voila_agent/main.py`

**Changes:**

```python
async def entrypoint(ctx: JobContext):
    # ... existing config fetch code ...

    # Connect to room
    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)
    logger.info(f"[VoilaAgent] Connected to room")

    # ✅ NEW: Wait for participant to join
    logger.info(f"[VoilaAgent] Waiting for participant to join...")
    participant = await ctx.wait_for_participant()
    logger.info(f"[VoilaAgent] Participant {participant.identity} joined")

    # ✅ NEW: Wait for participant's audio track to be published and subscribed
    audio_track = None
    max_wait_seconds = 30
    check_interval = 0.5
    checks = int(max_wait_seconds / check_interval)

    for i in range(checks):
        # Check if participant has published an audio track
        for pub in participant.track_publications.values():
            if pub.kind == rtc.TrackKind.KIND_AUDIO and pub.subscribed:
                audio_track = pub.track
                logger.info(f"[VoilaAgent] Found subscribed audio track: {pub.sid}")
                break

        if audio_track:
            break

        if i % 10 == 0:  # Log every 5 seconds
            logger.info(f"[VoilaAgent] Still waiting for audio track... ({i * check_interval:.1f}s)")

        await asyncio.sleep(check_interval)

    if not audio_track:
        logger.error("[VoilaAgent] ERROR: Participant's audio track not available after 30s")
        await report_transcript(session_id, "system", "ERROR: Participant audio track timeout")
        return

    logger.info("[VoilaAgent] Audio track confirmed, starting assistant")

    # Configure LLM
    initial_ctx = llm.ChatContext()
    initial_ctx.messages.append(
        llm.ChatMessage(
            role="system",
            content=system_prompt,
        )
    )

    # ... rest of existing code ...

    # Start the assistant (NOW it's safe)
    assistant.start(ctx.room)
    logger.info(f"[VoilaAgent] Voice assistant started")

    # ... existing event handlers and timeout code ...
```

---

#### Fix #3: Wait for voila_agent Before Speaking

**Goal:** Ensure caller waits for voila_agent's audio track before speaking initial message

**Files to Modify:**
- `agents/caller_agent/main.py`

**Changes:**

```python
async def run_caller_agent(session_id: str, config: Config) -> None:
    # ... existing setup code ...

    # Set up audio source for publishing our speech
    audio_source = rtc.AudioSource(sample_rate=24000, num_channels=1)
    track = rtc.LocalAudioTrack.create_audio_track("caller-audio", audio_source)
    options = rtc.TrackPublishOptions(source=rtc.TrackSource.SOURCE_MICROPHONE)
    await room.local_participant.publish_track(track, options)
    print("[CallerAgent] Published audio track")

    # ✅ CHANGED: Wait for voila_agent's audio track BEFORE speaking
    print("[CallerAgent] Waiting for voila_agent to join and publish audio...")
    wait_time = 0
    max_wait = 30  # Increased from 15 to 30 seconds

    while agent_audio_track is None and wait_time < max_wait:
        await asyncio.sleep(0.5)
        wait_time += 0.5

        # Log progress every 5 seconds
        if int(wait_time) % 5 == 0 and wait_time == int(wait_time):
            print(f"[CallerAgent] Still waiting for voila_agent... ({int(wait_time)}s / {max_wait}s)")

    if agent_audio_track is None:
        print(f"[CallerAgent] ERROR: Voila agent did not publish audio within {max_wait} seconds")
        await agent.conv_manager.report_turn("system", "ERROR: Voila agent timeout")
        await room.disconnect()
        return

    print("[CallerAgent] Voila agent ready! Proceeding with initial message...")

    # ✅ NOW speak initial message (voila_agent is confirmed ready)
    if scenario.initial_message:
        print(f"[CallerAgent] Speaking initial message: {scenario.initial_message}")
        await speak(agent, audio_source, scenario.initial_message)
        await agent.conv_manager.report_turn("caller", scenario.initial_message)
    else:
        print("[CallerAgent] No initial message specified")

    # Set up audio stream to receive agent's audio
    audio_stream = rtc.AudioStream(agent_audio_track)
    print("[CallerAgent] Listening for agent's response...")

    # ... existing conversation loop code ...
```

---

### P1: Important Fixes

#### Fix #4: Add Conversation End Signal

**Goal:** Allow caller to signal when goal is achieved

**Files to Modify:**
- `agents/caller_agent/persona_handler.py`
- `agents/caller_agent/main.py`

**Changes:**

**File 1: `persona_handler.py`**

```python
def build_system_prompt(scenario: Scenario) -> str:
    """Build the system prompt for the caller persona."""
    prompt = f"""You are a simulated caller with the following persona:
{scenario.persona_description}

Your goal: {scenario.goal}
"""

    if scenario.success_criteria:
        prompt += f"\nSuccess criteria: {scenario.success_criteria}"

    prompt += """

Instructions:
- Stay in character as the persona described above
- Pursue your goal naturally through conversation
- Respond as a real person would — concise, conversational (1-3 sentences)
- Keep your responses realistic in length

✅ NEW: End signal instruction
- When your goal has been achieved OR you determine it cannot be achieved,
  include the phrase [CONVERSATION_END] at the end of your response
- Example: "Thank you for your help! [CONVERSATION_END]"
- Example: "I understand you can't help with that. [CONVERSATION_END]"

- Do not break character or mention that you are an AI
"""

    return prompt
```

**File 2: `main.py`**

```python
async def run_caller_agent(session_id: str, config: Config) -> None:
    # ... existing code ...

    # Conversation loop - listen to agent, transcribe, respond
    async for frame_event in audio_stream:
        # ... existing audio processing ...

        if silence_frames >= SILENCE_THRESHOLD:
            # ... existing transcription code ...

            if agent_text:
                print(f"[CallerAgent] Agent said: {agent_text}")
                await agent.conv_manager.report_turn("agent", agent_text)

                # Check if conversation should end
                if agent.conv_manager.should_end:
                    print("[CallerAgent] Max turns reached, ending")
                    break

                # Generate and speak response
                response = await agent.generate_response(agent_text)
                print(f"[CallerAgent] Responding: {response}")

                # ✅ NEW: Check for conversation end marker
                if "[CONVERSATION_END]" in response:
                    print("[CallerAgent] Detected [CONVERSATION_END] marker")

                    # Report the final message (without the marker)
                    clean_response = response.replace("[CONVERSATION_END]", "").strip()
                    await speak(agent, audio_source, clean_response)
                    await agent.conv_manager.report_turn("caller", clean_response)

                    # Mark conversation as ended
                    agent.conv_manager.ended = True
                    agent.conv_manager.end_reason = "goal_achieved"

                    print("[CallerAgent] Goal achieved, ending conversation")
                    break
                else:
                    # Normal response
                    await speak(agent, audio_source, response)
                    await agent.conv_manager.report_turn("caller", response)

                # Log latency
                agent.latency_tracker.log_turn_latency()

            # ... existing state reset code ...

    # ... existing cleanup code ...
```

---

#### Fix #5: Add Health Check Endpoint

**Goal:** Allow frontend to check if both agents are connected

**Files to Create:**
- `src/app/api/realtime/sessions/[sessionId]/health/route.ts`

**New File:**

```typescript
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/realtime-voice";
import { getParticipants } from "@/lib/livekit";
import { PARTICIPANT_PREFIX } from "@/lib/livekit/types";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;

    const session = await getSession(sessionId);

    if (!session) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    if (!session.roomName) {
      return NextResponse.json(
        { error: "Session has no room" },
        { status: 400 }
      );
    }

    // Get participants in the room
    const participants = await getParticipants(session.roomName);

    // Check for voila_agent (identity starts with "agent-")
    const voilaAgent = participants.find((p) =>
      p.identity.startsWith(PARTICIPANT_PREFIX.AGENT)
    );

    // Check for caller_agent (identity starts with "caller-")
    const callerAgent = participants.find((p) =>
      p.identity.startsWith(PARTICIPANT_PREFIX.CALLER)
    );

    // Count audio tracks
    const voilaAudioTracks = voilaAgent
      ? Array.from(voilaAgent.tracks.values()).filter(
          (t) => t.type === "AUDIO"
        ).length
      : 0;

    const callerAudioTracks = callerAgent
      ? Array.from(callerAgent.tracks.values()).filter(
          (t) => t.type === "AUDIO"
        ).length
      : 0;

    const bothConnected = !!voilaAgent && !!callerAgent;
    const bothPublishingAudio = voilaAudioTracks > 0 && callerAudioTracks > 0;

    return NextResponse.json({
      sessionId,
      status: session.status,
      voilaAgent: {
        connected: !!voilaAgent,
        identity: voilaAgent?.identity,
        audioTracks: voilaAudioTracks,
      },
      callerAgent: {
        connected: !!callerAgent,
        identity: callerAgent?.identity,
        audioTracks: callerAudioTracks,
        spawned: session.callerAgentSpawned ?? false,
        error: session.callerAgentError,
      },
      ready: bothConnected && bothPublishingAudio,
      participantCount: participants.length,
    });
  } catch (error) {
    console.error("Failed to check session health:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to check health",
      },
      { status: 500 }
    );
  }
}
```

**Usage:**

```bash
curl http://localhost:3000/api/realtime/sessions/{sessionId}/health

# Response:
{
  "sessionId": "abc-123",
  "status": "active",
  "voilaAgent": {
    "connected": true,
    "identity": "agent-abc-123",
    "audioTracks": 1
  },
  "callerAgent": {
    "connected": true,
    "identity": "caller-abc-123",
    "audioTracks": 1,
    "spawned": true,
    "error": null
  },
  "ready": true,
  "participantCount": 2
}
```

---

#### Fix #6: Add Caller Process Cleanup on Session End

**Goal:** Ensure caller Python process is killed when session ends

**Files to Modify:**
- `src/lib/realtime-voice/session-manager.ts`

**Changes:**

```typescript
import { killCallerAgent } from "./caller-agent-spawner";

/**
 * Cleanup a session (stop egresses and delete LiveKit room)
 */
export async function cleanupSession(sessionId: string): Promise<void> {
  const session = await getSession(sessionId);
  if (!session) return;

  // ✅ NEW: Kill caller agent process first
  if (session.callerAgentProcessId) {
    console.log(`[Session] Killing caller agent: ${session.callerAgentProcessId}`);
    try {
      await killCallerAgent(sessionId);
    } catch (error) {
      console.warn(`[Session] Failed to kill caller agent:`, error);
    }
  }

  // ... existing egress cleanup code ...

  // ... existing room deletion code ...
}
```

---

### P2: Enhancement Ideas

#### Enhancement #1: Add Distributed Tracing

**Goal:** Better debugging across distributed components

**Suggestion:** Implement OpenTelemetry tracing with spans for:
- Session creation
- Agent dispatch
- Caller spawn
- Audio track subscription
- Each conversation turn

**Benefit:** Visualize timing and identify bottlenecks

---

#### Enhancement #2: Add Agent Orchestrator Service

**Goal:** Centralized management of agent lifecycle

**Suggestion:** Create a new service that:
1. Monitors voila_agent worker health
2. Waits for voila_agent ready signal
3. Then spawns caller_agent
4. Monitors both health during conversation
5. Handles restarts on failure

**Benefit:** More reliable and observable

---

#### Enhancement #3: Add Voice Metrics Support

**Goal:** Evaluate voice quality, not just content

**Current State:** Only content metrics are evaluated (task completion, instruction following, etc.)

**Missing:** Voice metrics like:
- Response latency
- Speech naturalness
- Turn-taking quality
- Voice consistency

**How to Add:**
1. Use LiveKit Egress to record room audio
2. Download recording after session ends
3. Extract audio features (already have logic in `src/lib/audio/features.ts`)
4. Run voice metric evaluation

**Benefit:** Complete evaluation parity with audio upload mode

---

## Task List

### Phase 1: Critical Fixes (P0) - Must Complete First

#### Task 1.1: Integrate Caller Agent Spawning

**Objective:** Ensure caller_agent Python process is spawned when a session is created

**Files to Modify:**
- `src/lib/realtime-voice/session-manager.ts`

**Steps:**
1. Import `spawnCallerAgent` from `./caller-agent-spawner`
2. After `dispatchAgentToRoom()` call, generate caller token
3. Call `spawnCallerAgent()` with session ID, room name, and token
4. Update database with spawn result:
   - If success: Store process ID in `callerAgentProcessId`
   - If failure: Set `callerAgentSpawned=false`, store error, mark session as "failed"
5. Log spawn status for debugging

**Acceptance Criteria:**
- Session creation logs show "Spawning caller agent"
- Database shows `callerAgentProcessId` populated
- Python process appears in `ps aux | grep caller_agent`

**Estimated Effort:** 30 minutes

---

#### Task 1.2: Add User's Agent Ready Wait (caller_agent)

**Objective:** Make caller_agent wait for user's agent audio track before speaking initial message

**Files to Modify:**
- `agents/caller_agent/main.py`

**Steps:**
1. Move initial message speaking code to AFTER track wait
2. Change comment from "don't wait for agent audio track" to "wait for agent audio track"
3. Increase timeout from 15s to 30s
4. Add progress logging every 5 seconds
5. If timeout, report error to backend and exit
6. Only speak initial message after user's agent track is confirmed

**Acceptance Criteria:**
- Logs show "Waiting for user's agent to join and publish audio..."
- Logs show "User's agent ready! Proceeding with initial message..."
- Initial message is spoken AFTER user's agent is ready
- No timeout errors in normal operation

**Estimated Effort:** 30 minutes

---

#### Task 1.3: Verify Environment Setup

**Objective:** Ensure all required environment variables are set and user's agent is running

**Steps:**
1. Check `.env.local` for:
   - `LIVEKIT_URL`
   - `LIVEKIT_API_KEY`
   - `LIVEKIT_API_SECRET`
   - `GROQ_API_KEY`
   - `DEEPGRAM_API_KEY`
   - `FAL_AI_API_KEY` (or `FAL_KEY`)
   - `VOILA_API_URL` (should be `http://localhost:3000` for local dev)
2. Ensure user's LiveKit agent is running and registered:
   - **If using the example voila_agent:**
     ```bash
     cd agents/voila_agent
     python main.py dev
     ```
   - **If using custom agent:** Ensure it's running and registered with LiveKit Cloud
3. Check it registers with LiveKit Cloud (logs should show "Worker registered")
4. Verify Python dependencies installed for caller_agent:
   ```bash
   cd agents/caller_agent && pip install -r requirements.txt
   ```

**Acceptance Criteria:**
- All environment variables present
- User's agent shows "Worker registered" in logs
- Caller agent Python environment has all dependencies

**Estimated Effort:** 20 minutes

---

#### Task 1.4: Test End-to-End Conversation

**Objective:** Verify that the fixes enable a working conversation

**Steps:**
1. Start voila_agent worker (if not already running):
   ```bash
   cd agents/voila_agent
   python main.py dev
   ```
2. Start Next.js dev server:
   ```bash
   npm run dev
   ```
3. Create a test run in voice mode via UI or API
4. Trigger execution: `POST /api/runs/{runId}/execute`
5. Monitor logs from:
   - Next.js server (session creation, caller spawn)
   - voila_agent worker (dispatch, track subscription)
   - caller_agent process (connection, initial message)
6. Verify conversation flows:
   - Initial message spoken by caller
   - Voila_agent responds
   - Turns continue
   - Conversation ends (max turns or end marker)

**Expected Logs:**

```
# Next.js
[SessionManager] Spawning caller agent for session abc-123
[SessionManager] Caller agent spawned: local-12345

# voila_agent
[VoilaAgent] Dispatched to room: voila-test-abc-123
[VoilaAgent] Waiting for audio track...
[VoilaAgent] Audio track confirmed, starting assistant
[VoilaAgent] User said: Hi, I need help with...
[VoilaAgent] Agent said: Of course! How can I help?

# caller_agent
[CallerAgent] Waiting for voila_agent to join and publish audio...
[CallerAgent] Voila agent ready! Proceeding with initial message...
[CallerAgent] Speaking initial message: Hi, I need help with...
[CallerAgent] Agent said: Of course! How can I help?
[CallerAgent] Responding: I'm looking for...
```

**Acceptance Criteria:**
- No timeout errors
- Both agents exchange at least 3 turns
- Conversation completes successfully
- Database shows conversation record with transcript
- Evaluation scores saved

**Estimated Effort:** 1 hour (includes debugging)

---

### Phase 2: Important Improvements (P1) - High Value

#### Task 2.1: Add Conversation End Signal

**Objective:** Allow caller to end conversation when goal is achieved

**Files to Modify:**
- `agents/caller_agent/persona_handler.py`
- `agents/caller_agent/main.py`

**Steps:**
1. Update `build_system_prompt()` to include `[CONVERSATION_END]` instruction
2. Update conversation loop in `run_caller_agent()`:
   - After generating response, check if it contains `[CONVERSATION_END]`
   - If yes:
     - Remove marker from spoken text
     - Speak the clean response
     - Report to backend
     - Set `agent.conv_manager.ended = True`
     - Set `agent.conv_manager.end_reason = "goal_achieved"`
     - Break loop
3. Test with a scenario where goal can be achieved

**Acceptance Criteria:**
- Caller's system prompt includes end marker instruction
- Caller can end conversation before max turns
- Logs show "Goal achieved, ending conversation"
- Database shows stop_reason includes "goal_achieved"

**Estimated Effort:** 45 minutes

---

#### Task 2.2: Add Session Health Check Endpoint

**Objective:** Provide endpoint to check if both agents are connected

**Files to Create:**
- `src/app/api/realtime/sessions/[sessionId]/health/route.ts`

**Steps:**
1. Create new route file
2. Implement `GET` handler:
   - Fetch session from database
   - Call `getParticipants(roomName)` from LiveKit
   - Find voila_agent participant (identity starts with "agent-")
   - Find caller_agent participant (identity starts with "caller-")
   - Count audio tracks for each
   - Return status object with connection details
3. Test endpoint with curl

**Acceptance Criteria:**
- Endpoint returns 200 with agent connection status
- Shows audio track counts
- Indicates if both agents are ready
- Can be called from frontend for monitoring

**Estimated Effort:** 30 minutes

---

#### Task 2.3: Add Caller Process Cleanup

**Objective:** Kill caller Python process when session ends

**Files to Modify:**
- `src/lib/realtime-voice/session-manager.ts`

**Steps:**
1. Import `killCallerAgent` from `./caller-agent-spawner`
2. In `cleanupSession()` function, add step before egress cleanup:
   - Check if `session.callerAgentProcessId` exists
   - Call `killCallerAgent(sessionId)`
   - Wrap in try-catch (process might already be dead)
   - Log result
3. Test by manually ending a session

**Acceptance Criteria:**
- Caller Python process is killed when session ends
- No zombie processes after multiple test runs
- Works for both normal end and forced cleanup

**Estimated Effort:** 20 minutes

---

### Phase 3: Optional Enhancements (P2) - Future Work

#### Task 3.1: Add OpenTelemetry Tracing

**Objective:** Instrument code with distributed tracing

**Steps:**
1. Add OpenTelemetry packages to dependencies
2. Initialize tracer in Next.js and both Python agents
3. Create spans for:
   - Session creation
   - Agent dispatch
   - Caller spawn
   - Track subscription
   - Each conversation turn
4. Configure export to Jaeger or Honeycomb

**Estimated Effort:** 4 hours

---

#### Task 3.2: Add Voice Metrics Evaluation

**Objective:** Enable voice quality metrics for LiveKit sessions

**Steps:**
1. Add LiveKit Egress recording on session start
2. Download recording file after session ends
3. Extract audio features using existing `src/lib/audio/features.ts` code
4. Update `processor.ts` to run voice metrics if audio features exist
5. Test with a voice conversation

**Estimated Effort:** 6 hours

---

#### Task 3.3: Create Agent Orchestrator Service

**Objective:** Centralized lifecycle management

**Steps:**
1. Create new `src/lib/realtime-voice/orchestrator-service.ts`
2. Implement functions:
   - `ensureVoilaAgentReady()`
   - `spawnAndMonitorCaller()`
   - `monitorBothAgents()`
   - `restartOnFailure()`
3. Refactor session creation to use orchestrator
4. Add health check polling

**Estimated Effort:** 8 hours

---

## Verification Plan

### Step 1: Pre-Flight Checks

**Before starting any conversation test:**

1. **Ensure your LiveKit agent is running and registered:**

   **Option A: Using the example voila_agent:**
   ```bash
   cd agents/voila_agent
   python main.py dev
   ```

   **Expected output:**
   ```
   [INFO] Worker registered
   [INFO] Listening for agent dispatch events...
   ```

   **Option B: Using your own custom agent:**
   - Ensure it's registered with LiveKit Cloud
   - Note the `agentName` it's registered under
   - Use that name when creating test runs in Voila

2. **Check environment variables:**
   ```bash
   # In project root
   grep -E "LIVEKIT|GROQ|DEEPGRAM|FAL" .env.local
   ```

   **Should show:**
   ```
   LIVEKIT_URL=wss://...
   LIVEKIT_API_KEY=...
   LIVEKIT_API_SECRET=...
   GROQ_API_KEY=...
   DEEPGRAM_API_KEY=...
   FAL_AI_API_KEY=...
   ```

3. **Verify Python dependencies:**
   ```bash
   cd agents/caller_agent && pip list | grep -E "livekit|deepgram|fal|groq"
   cd agents/voila_agent && pip list | grep -E "livekit|deepgram|openai"
   ```

---

### Step 2: Unit Test - Caller Agent Spawn

**Test that caller_agent can be spawned successfully:**

```bash
# Terminal 1: Start Next.js (to provide API)
npm run dev

# Terminal 2: Test spawn directly
cd src/lib/realtime-voice
node -e "
const { spawnCallerAgent } = require('./caller-agent-spawner.ts');
const result = await spawnCallerAgent({
  sessionId: 'test-123',
  roomName: 'test-room',
  callerToken: 'test-token'
});
console.log(result);
"
```

**Expected output:**
```json
{
  "processId": "local-12345",
  "spawned": true,
  "error": null
}
```

**Verify process is running:**
```bash
ps aux | grep caller_agent
# Should show: python3 agents/caller_agent/main.py --session-id test-123
```

**Cleanup:**
```bash
# Kill the test process
pkill -f "caller_agent.*test-123"
```

---

### Step 3: Integration Test - Full Session Creation

**Test that a session is created with both agents:**

```bash
curl -X POST http://localhost:3000/api/realtime/sessions/create \
  -H "Content-Type: application/json" \
  -d '{
    "testRunId": "test-run-uuid",
    "scenarioId": "test-scenario-uuid",
    "agentId": "test-agent-uuid"
  }'
```

**Expected response:**
```json
{
  "sessionId": "abc-123-def",
  "roomName": "voila-test-abc-123-def",
  "agentConnectionUrl": "wss://...",
  "agentToken": "...",
  "status": "pending",
  "dispatch": {
    "dispatched": true,
    "agentName": "voila_agent",
    "dispatchId": "...",
    "error": null
  }
}
```

**Verify both agents:**

```bash
# Check database
sqlite3 sqlite.db "SELECT id, status, callerAgentSpawned, dispatchedAgentName FROM livekit_sessions WHERE id='abc-123-def';"

# Should show:
# abc-123-def|pending|1|voila_agent

# Check caller process
ps aux | grep "caller_agent.*abc-123-def"

# Check LiveKit participants
curl "http://localhost:3000/api/realtime/sessions/abc-123-def/health"
```

**Expected health response:**
```json
{
  "voilaAgent": {
    "connected": true,
    "audioTracks": 1
  },
  "callerAgent": {
    "connected": true,
    "audioTracks": 1,
    "spawned": true
  },
  "ready": true
}
```

---

### Step 4: E2E Test - Full Conversation

**Run a complete conversation from start to finish:**

1. **Create test data:**
   ```bash
   curl -X POST http://localhost:3000/api/test/seed-realtime
   ```

   **Expected:** Creates 1 agent, 1 scenario, 1 test run

2. **Execute test run:**
   ```bash
   # Get the test run ID from seed response
   curl -X POST http://localhost:3000/api/runs/{testRunId}/execute
   ```

3. **Monitor logs in real-time:**

   **Terminal 1 (voila_agent):**
   ```bash
   cd agents/voila_agent
   python main.py dev
   ```

   **Expected logs:**
   ```
   [VoilaAgent] Dispatched to room: voila-test-{sessionId}
   [VoilaAgent] Session ID: {sessionId}
   [VoilaAgent] Loaded config - Model: gemini-2.0-flash
   [VoilaAgent] Connected to room
   [VoilaAgent] Waiting for audio track...
   [VoilaAgent] Audio track confirmed, starting assistant
   [VoilaAgent] User said: Hi, I need help with my account
   [VoilaAgent] Agent said: Of course! I'd be happy to help...
   ```

   **Terminal 2 (Next.js - shows caller_agent spawn):**
   ```bash
   npm run dev
   ```

   **Expected logs:**
   ```
   [SessionManager] Spawning caller agent for session {sessionId}
   [Caller abc12345] Connecting to room: voila-test-{sessionId}
   [Caller abc12345] Connected to room
   [Caller abc12345] Published audio track
   [Caller abc12345] Waiting for voila_agent to join and publish audio...
   [Caller abc12345] Voila agent ready! Proceeding with initial message...
   [Caller abc12345] Speaking initial message: Hi, I need help with...
   [Caller abc12345] Agent said: Of course! I'd be happy to help...
   [Caller abc12345] Responding: I'm looking for information about...
   ```

4. **Check conversation progress:**
   ```bash
   # While conversation is running
   curl http://localhost:3000/api/realtime/sessions/{sessionId}/status
   ```

   **Expected response:**
   ```json
   {
     "sessionId": "...",
     "status": "active",
     "turnCount": 3,
     "liveTranscript": [
       { "role": "caller", "content": "Hi, I need help...", "timestamp": "..." },
       { "role": "agent", "content": "Of course! I'd be happy...", "timestamp": "..." },
       { "role": "caller", "content": "I'm looking for...", "timestamp": "..." }
     ]
   }
   ```

5. **Wait for conversation to complete** (max 2 minutes)

6. **Verify final results:**

   **Check conversation record:**
   ```sql
   sqlite3 sqlite.db "
   SELECT
     c.id,
     c.source,
     c.status,
     c.turn_count,
     c.stop_reason,
     json_array_length(c.transcript) as transcript_length
   FROM conversations c
   WHERE c.livekit_session_id = '{sessionId}';
   "
   ```

   **Expected:**
   ```
   {conversationId}|livekit|completed|6|conversation_end|6
   ```

   **Check evaluation:**
   ```sql
   sqlite3 sqlite.db "
   SELECT
     e.id,
     e.status,
     e.overall_score,
     e.pass_fail,
     (SELECT COUNT(*) FROM evaluation_scores es WHERE es.evaluation_id = e.id) as metric_count
   FROM evaluations e
   WHERE e.conversation_id = (
     SELECT id FROM conversations WHERE livekit_session_id = '{sessionId}'
   );
   "
   ```

   **Expected:**
   ```
   {evaluationId}|completed|7.25|1|4
   ```
   (4 content metrics evaluated, overall score 7.25, passed)

   **Check individual scores:**
   ```sql
   sqlite3 sqlite.db "
   SELECT
     es.metric_name,
     es.score,
     es.max_score,
     ROUND((es.score * 10.0 / es.max_score), 2) as normalized
   FROM evaluation_scores es
   WHERE es.evaluation_id = (
     SELECT e.id FROM evaluations e
     JOIN conversations c ON c.id = e.conversation_id
     WHERE c.livekit_session_id = '{sessionId}'
   );
   "
   ```

   **Expected:**
   ```
   Task Completion|8|10|8.0
   Instruction Following|7|10|7.0
   Conversation Naturalness|7|10|7.0
   Hallucination Detection|7|10|7.0
   ```

---

### Step 5: Negative Test - Handle Failures

**Test error handling when things go wrong:**

1. **Test: Caller spawn failure**
   ```bash
   # Break Python path
   export CALLER_AGENT_PYTHON="/invalid/python"

   # Try to create session
   curl -X POST http://localhost:3000/api/realtime/sessions/create -H "Content-Type: application/json" -d '{...}'

   # Check session status
   sqlite3 sqlite.db "SELECT status, callerAgentSpawned, callerAgentError FROM livekit_sessions WHERE id='{sessionId}';"
   ```

   **Expected:**
   ```
   failed|0|Python executable not found at: /invalid/python
   ```

2. **Test: voila_agent not running**
   ```bash
   # Kill voila_agent worker
   pkill -f "voila_agent.*dev"

   # Try to create session
   # Dispatch will succeed but agent won't join

   # Check health after 30s
   curl http://localhost:3000/api/realtime/sessions/{sessionId}/health
   ```

   **Expected:**
   ```json
   {
     "voilaAgent": { "connected": false },
     "callerAgent": { "connected": true },
     "ready": false
   }
   ```

3. **Test: Network timeout**
   ```bash
   # Set short timeout in caller_agent code (for testing)
   # max_wait = 5  # (instead of 30)

   # Start session without voila_agent running
   # Caller should timeout after 5s
   ```

   **Expected logs:**
   ```
   [CallerAgent] ERROR: Voila agent did not publish audio within 5 seconds
   ```

---

### Step 6: Performance Test

**Verify latency is acceptable:**

1. **Check caller_agent latency tracking:**

   **Expected logs during conversation:**
   ```
   [Latency] Turn 1: {'stt_ms': 234.5, 'llm_ms': 456.2, 'tts_ms': 1234.7, 'publish_ms': 45.3, 'total_ms': 1970.7}
   [Latency] Turn 2: {'stt_ms': 198.1, 'llm_ms': 389.4, 'tts_ms': 1187.3, 'publish_ms': 42.1, 'total_ms': 1816.9}
   ```

   **Acceptable ranges:**
   - STT: 200-500ms (Deepgram is fast)
   - LLM: 300-1000ms (depends on model)
   - TTS: 1000-2000ms (fal.ai F5 TTS is slow, Kokoro is faster)
   - Publish: <100ms
   - **Total: <3000ms per turn** (acceptable for voice conversations)

2. **Optimize if needed:**
   - Switch to `fal-ai/kokoro/american-english` TTS (faster, $0.02/1k chars)
   - Reduce `max_tokens` in caller LLM call (currently 80)
   - Use streaming TTS (future enhancement)

---

### Success Criteria Summary

**The implementation is verified successful when:**

✅ **Phase 1 (P0) Complete:**
- [ ] Caller agent spawns automatically on session creation
- [ ] Both agents wait for each other's tracks before speaking
- [ ] Initial message is heard by voila_agent
- [ ] Conversation has at least 3 turns
- [ ] Conversation completes without timeouts
- [ ] Database shows completed conversation with transcript
- [ ] Evaluation runs and saves scores

✅ **Phase 2 (P1) Complete:**
- [ ] Caller can end conversation with `[CONVERSATION_END]` marker
- [ ] Health check endpoint shows both agents connected
- [ ] Caller process is killed when session ends
- [ ] No zombie processes after multiple runs

✅ **Quality Metrics:**
- [ ] Average latency per turn < 3 seconds
- [ ] 95% of conversations complete successfully
- [ ] Evaluation scores are consistent with text simulation mode
- [ ] Logs provide clear debugging information

---

## Appendix: File Reference

### TypeScript Files

| File Path | Purpose |
|-----------|---------|
| `src/lib/livekit/client.ts` | LiveKit SDK client, token generation |
| `src/lib/livekit/room-manager.ts` | Room creation, agent dispatch |
| `src/lib/livekit/types.ts` | TypeScript types for LiveKit |
| `src/lib/realtime-voice/session-manager.ts` | Session lifecycle management |
| `src/lib/realtime-voice/orchestrator.ts` | High-level session orchestration |
| `src/lib/realtime-voice/processor.ts` | Post-conversation processing |
| `src/lib/realtime-voice/caller-agent-spawner.ts` | Python process spawning |
| `src/app/api/realtime/sessions/create/route.ts` | Session creation API |
| `src/app/api/realtime/agent/config/route.ts` | Agent config API (for voila_agent) |
| `src/app/api/realtime/agent/transcript/route.ts` | Transcript reporting API |
| `src/db/schema/livekit-sessions.ts` | Database schema for sessions |

### Python Files

| File Path | Purpose |
|-----------|---------|
| `agents/voila_agent/main.py` | LiveKit Cloud agent (responds to dispatch) |
| `agents/caller_agent/main.py` | Simulated caller agent (spawned by Next.js) |
| `agents/caller_agent/config.py` | Configuration management |
| `agents/caller_agent/persona_handler.py` | Persona/scenario fetching and prompt building |
| `agents/caller_agent/conversation_manager.py` | Turn tracking and reporting |
| `agents/caller_agent/tts_falai.py` | fal.ai TTS integration |

### Documentation Files

| File Path | Purpose |
|-----------|---------|
| `CLAUDE.md` | Project setup and commands |
| `LIVEKIT_ANALYSIS.md` | This file - analysis and tasks |
| `SIMULATION_PIPELINE.md` | Text simulation pipeline docs |
| `.claude/memory/MEMORY.md` | Project patterns and learnings |

---

## Questions or Issues?

If you encounter problems during implementation:

1. **Check logs** - Both agents log extensively
2. **Use health check** - `/api/realtime/sessions/{sessionId}/health`
3. **Verify environment** - All API keys set correctly
4. **Test components individually** - Spawn caller manually, check voila_agent worker
5. **Consult this document** - All known issues documented above

Good luck! 🚀

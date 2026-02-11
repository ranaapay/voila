# Voila - 3-Person Parallel Development Plan

> **Based on:** `wednesday-plan.md`
> **Approach:** 3 people working simultaneously, each owns complete problems
> **UI:** Done last, after backend APIs are confirmed working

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
┌─────────────────────────────────────────────────────────────────────────────┐
│                    PHASE 1: PARALLEL CORE WORK                               │
└─────────────────────────────────────────────────────────────────────────────┘

P1: Audio Fix ─────────────────────────────────────┐
    │                                              │
    ├─► Silero VAD (both agents)                   │
    │                                              │
    └─► TurnManager                                │  ALL PARALLEL
                                                   │  No dependencies
P2: Worker Pattern (caller) ──────────────────────┤
    │                                              │
    ├─► Worker Pattern (support)                   │
    │                                              │
    └─► Dockerfiles + fly.toml                     │
                                                   │
P3: Telemetry Schema ─────────────────────────────┤
    │                                              │
    ├─► Telemetry API ◄─────────────────────────────── [CHECKPOINT 1: P3 PUSH]
    │                                              │
    └─► Voila Score Logic                          │

┌─────────────────────────────────────────────────────────────────────────────┐
│                    PHASE 2: CHECKPOINT PUSHES                                │
└─────────────────────────────────────────────────────────────────────────────┘

[CHECKPOINT 1] P3 pushes Telemetry API ────────────► P1 UNBLOCKED for telemetry
                                                     reporting in agents

[CHECKPOINT 2] P1 pushes Audio/VAD/TurnManager ───► Can test conversations

[CHECKPOINT 3] P2 pushes Worker Patterns ─────────► P2 can build dispatch.ts

┌─────────────────────────────────────────────────────────────────────────────┐
│                    PHASE 3: INTEGRATION                                      │
└─────────────────────────────────────────────────────────────────────────────┘

[CHECKPOINT 4] P2 pushes Dispatch + Session Mgr ──► Full flow works!
                                                    P3 can test UI with real data

[CHECKPOINT 5] P3 pushes Voila Score + UI ────────► Demo ready!

[CHECKPOINT 6] P2 deploys to Fly.io ──────────────► Production ready!
```

---

## Checkpoints (Push to Unblock)

### CHECKPOINT 1: P3 pushes Telemetry API
```
┌─────────────────────────────────────────────────────────────┐
│  P3: "Telemetry API is live, tested with curl"              │
│  → P1 is UNBLOCKED to add telemetry reporting               │
└─────────────────────────────────────────────────────────────┘
```
**P3 must push:**
- `src/db/schema/voice-telemetry.ts`
- `src/app/api/realtime/telemetry/route.ts`

**P3 announces:** `@team CHECKPOINT 1 DONE - Telemetry API ready`

---

### CHECKPOINT 2: P1 pushes Audio/VAD/TurnManager
```
┌─────────────────────────────────────────────────────────────┐
│  P1: "VAD and TurnManager working, tested in conversation"  │
│  → Can test full conversations for quality                  │
└─────────────────────────────────────────────────────────────┘
```
**P1 must push:**
- `agents/shared/` directory
- Silero VAD changes in both agents
- TurnManager integration

**P1 announces:** `@team CHECKPOINT 2 DONE - VAD/TurnManager ready`

---

### CHECKPOINT 3: P2 pushes Worker Patterns
```
┌─────────────────────────────────────────────────────────────┐
│  P2: "Workers running locally with entrypoint()"            │
│  → P2 can now build dispatch.ts                             │
└─────────────────────────────────────────────────────────────┘
```
**P2 must push:**
- Worker pattern changes in both agents
- Dockerfiles
- fly.toml configs

**P2 announces:** `@team CHECKPOINT 3 DONE - Workers ready locally`

---

### CHECKPOINT 4: P2 pushes Dispatch + Session Manager
```
┌─────────────────────────────────────────────────────────────┐
│  P2: "Dispatch working, sessions use workers"               │
│  → Full integration is possible                             │
└─────────────────────────────────────────────────────────────┘
```
**P2 must push:**
- `src/lib/livekit/dispatch.ts`
- Updated `session-manager.ts`

**P2 announces:** `@team CHECKPOINT 4 DONE - Dispatch ready, test full flow!`

---

### CHECKPOINT 5: P3 pushes Voila Score + UI
```
┌─────────────────────────────────────────────────────────────┐
│  P3: "UI showing scores and telemetry"                      │
│  → Demo ready!                                              │
└─────────────────────────────────────────────────────────────┘
```
**P3 must push:**
- `src/lib/evaluation/voila-score.ts`
- All UI components
- Session detail page integration

**P3 announces:** `@team CHECKPOINT 5 DONE - UI ready for demo!`

---

### CHECKPOINT 6: P2 deploys to Fly.io
```
┌─────────────────────────────────────────────────────────────┐
│  P2: "Workers deployed and responding to dispatch"          │
│  → Production ready!                                        │
└─────────────────────────────────────────────────────────────┘
```
**P2 must complete:**
- Deploy caller worker
- Deploy support worker
- Test with production LiveKit

**P2 announces:** `@team CHECKPOINT 6 DONE - Production deployment complete!`

---

## Person 1 (P1) - Audio & Turn-Taking

**Owns:** Problem 2 (Overlapping Speech) + Problem 3 (Saved Audio)

### Core Work (No Dependencies)

#### 1. Fix Saved Audio Sample Rate Bug
**Files:**
- `agents/caller_agent/main.py:647`
- `agents/caller_agent/main.py:445`
- `agents/caller_agent/cloudinary_upload.py:141`

```python
# In speak() function, around line 647
tts_sample_rate = 24000  # Default fallback
if all_audio:
    raw_audio = b"".join(all_audio)
    if raw_audio[:4] == b"RIFF":
        import struct
        tts_sample_rate = struct.unpack('<I', raw_audio[24:28])[0]
        print(f"[CallerAgent] TTS actual sample rate: {tts_sample_rate}")
        raw_audio = raw_audio[44:]
    agent.session_audio.append(raw_audio)
    agent.tts_sample_rate = tts_sample_rate

# When saving (line 445)
actual_rate = getattr(agent, 'tts_sample_rate', 24000)
wav_file.setframerate(actual_rate)
```

**Also update `cloudinary_upload.py:141`** to accept sample_rate parameter.

#### 2. Fix Silence Threshold
**File:** `agents/caller_agent/main.py:232`

```python
SILENCE_THRESHOLD = 25  # ~500ms (was 15)
```

#### 3. Create Shared Constants
**New files:**
- `agents/shared/__init__.py`
- `agents/shared/constants.py`

```python
# constants.py
SAMPLE_RATE = 48000
TTS_SAMPLE_RATE = 24000
CHANNELS = 1
SAMPLE_WIDTH = 2
FRAME_DURATION_MS = 20
SAMPLES_PER_FRAME = 960
```

#### 4. Implement Silero VAD (BOTH agents)
**Files:**
- `agents/caller_agent/main.py`
- `agents/support_agent/main.py`

```python
from livekit.plugins.silero import VAD as SileroVAD, VADEventType

_silero_vad = None

def get_vad():
    global _silero_vad
    if _silero_vad is None:
        _silero_vad = SileroVAD.load()
    return _silero_vad

# Replace energy-based VAD in audio loop:
vad = get_vad()
vad_stream = vad.stream()

async for frame_event in audio_stream:
    frame = frame_event.frame
    for vad_event in vad_stream.push_frame(frame):
        if vad_event.type == VADEventType.START_OF_SPEECH:
            is_speaking = True
            audio_buffer = []
        elif vad_event.type == VADEventType.END_OF_SPEECH:
            is_speaking = False
            # Process utterance...
    if is_speaking:
        audio_buffer.append(frame)
```

#### 5. Create TurnManager Class
**New file:** `agents/shared/turn_manager.py`

```python
from enum import Enum
import asyncio
import time

class TurnState(Enum):
    IDLE = "idle"
    LISTENING = "listening"
    PROCESSING = "processing"
    SPEAKING = "speaking"

class TurnManager:
    def __init__(self, role: str, min_silence_ms: int = 500):
        self.role = role
        self.min_silence_ms = min_silence_ms
        self.state = TurnState.IDLE
        self.other_party_speaking = False
        self.my_turn_event = asyncio.Event()
        self.current_speaker = None
        self.overlap_count = 0
        self.total_overlap_ms = 0

    def on_speech_start(self, speaker: str):
        if self.current_speaker and self.current_speaker != speaker:
            self.overlap_count += 1
        self.current_speaker = speaker
        if speaker != self.role:
            self.other_party_speaking = True
            self.my_turn_event.clear()
            self.state = TurnState.LISTENING

    def on_speech_end(self, speaker: str):
        self.current_speaker = None
        if speaker != self.role:
            self.other_party_speaking = False
            asyncio.create_task(self._signal_turn_after_silence())

    async def _signal_turn_after_silence(self):
        await asyncio.sleep(self.min_silence_ms / 1000)
        if not self.other_party_speaking:
            self.state = TurnState.PROCESSING
            self.my_turn_event.set()

    async def wait_for_turn(self, timeout: float = 30.0) -> bool:
        try:
            await asyncio.wait_for(self.my_turn_event.wait(), timeout)
            return True
        except asyncio.TimeoutError:
            return False

    def start_speaking(self):
        self.state = TurnState.SPEAKING
        self.my_turn_event.clear()
        self.current_speaker = self.role

    def stop_speaking(self):
        self.state = TurnState.LISTENING
        self.current_speaker = None

    def get_metrics(self) -> dict:
        return {"overlapCount": self.overlap_count, "totalOverlapMs": self.total_overlap_ms}
```

#### 6. Integrate TurnManager in Both Agents
**Files:** `caller_agent/main.py` and `support_agent/main.py`

```python
from shared.turn_manager import TurnManager

# In agent init:
self.turn_manager = TurnManager(role="caller", min_silence_ms=500)  # or "agent"

# In audio loop with VAD events:
if vad_event.type == VADEventType.START_OF_SPEECH:
    agent.turn_manager.on_speech_start(speaker="agent")  # other party
elif vad_event.type == VADEventType.END_OF_SPEECH:
    agent.turn_manager.on_speech_end(speaker="agent")
    if await agent.turn_manager.wait_for_turn():
        agent.turn_manager.start_speaking()
        await speak(response)
        agent.turn_manager.stop_speaking()
```

### After P3 Pushes Telemetry API

#### 7. Add Telemetry Reporting to LatencyTracker
**Files:** `caller_agent/main.py` and `support_agent/main.py`

```python
async def report_turn_telemetry(self, session_id: str, api_url: str):
    telemetry_data = {
        "sessionId": session_id,
        "turnTelemetry": {
            "turnIndex": self.turn_count,
            "speaker": self.role,
            "vadStartMs": self.timestamps.get("vad_start", 0),
            "vadEndMs": self.timestamps.get("vad_end", 0),
            "sttStartMs": self.timestamps.get("stt_start", 0),
            "sttEndMs": self.timestamps.get("stt_end", 0),
            "llmStartMs": self.timestamps.get("llm_start", 0),
            "llmEndMs": self.timestamps.get("llm_end", 0),
            "ttsStartMs": self.timestamps.get("tts_start", 0),
            "ttsEndMs": self.timestamps.get("tts_end", 0),
            "transcript": self.current_transcript,
            "responseText": self.current_response,
            "overlapWithPrevMs": self.turn_manager.total_overlap_ms,
        }
    }
    async with httpx.AsyncClient() as client:
        await client.post(f"{api_url}/api/realtime/telemetry", json=telemetry_data, timeout=5.0)
```

### Final Phase

- Help with integration testing
- Verify saved audio plays correctly
- Verify no overlapping speech

**P1 PUSH:** Audio fix + Silero VAD + TurnManager + telemetry reporting

---

## Person 2 (P2) - Worker Architecture

**Owns:** Problem 1 (Startup Delay / Worker Pool)

### Core Work (No Dependencies)

#### 1. Convert Caller Agent to Worker Pattern
**File:** `agents/caller_agent/main.py`

```python
from livekit.agents import JobContext, WorkerOptions, cli
from livekit.agents.voice import AutoSubscribe

async def entrypoint(ctx: JobContext) -> None:
    """Entry point when LiveKit dispatches a job to this worker."""
    room_name = ctx.room.name
    if not room_name.startswith("voila-test-"):
        print(f"[CallerAgent] Unexpected room name: {room_name}")
        return

    session_id = room_name.replace("voila-test-", "")
    print(f"[CallerAgent] Job received for session: {session_id}")

    config = Config.from_env()
    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)
    await run_caller_agent_with_context(ctx, session_id, config)


async def run_caller_agent_with_context(ctx: JobContext, session_id: str, config: Config):
    """Run caller agent using JobContext (room already connected)."""
    scenario = await fetch_scenario(session_id, config.voila_api_url)
    agent = CallerAgent(session_id, scenario, config)
    room = ctx.room  # Already connected!

    audio_source = rtc.AudioSource(sample_rate=48000, num_channels=1)
    track = rtc.LocalAudioTrack.create_audio_track("caller-audio", audio_source)
    options = rtc.TrackPublishOptions(source=rtc.TrackSource.SOURCE_MICROPHONE)
    await room.local_participant.publish_track(track, options)

    # Wait for responder (should be fast with workers)
    agent_audio_track = await wait_for_participant_audio(room, "agent_", timeout=5.0)
    if not agent_audio_track:
        print("[CallerAgent] ERROR: Responder not found")
        return

    # ... rest of conversation loop (same as before)


async def wait_for_participant_audio(room, prefix: str, timeout: float):
    deadline = time.time() + timeout
    while time.time() < deadline:
        for participant in room.remote_participants.values():
            if participant.identity.startswith(prefix):
                for pub in participant.track_publications.values():
                    if pub.kind == rtc.TrackKind.KIND_AUDIO and pub.track:
                        return pub.track
        await asyncio.sleep(0.1)
    return None


# Worker entry point
if __name__ == "__main__":
    load_dotenv(".env.local")
    load_dotenv(".env")
    config = Config.from_env()
    config.validate()

    cli.run_app(WorkerOptions(
        entrypoint_fnc=entrypoint,
        agent_name="voila-caller",
    ))
```

#### 2. Convert Support Agent to Worker Pattern
**File:** `agents/support_agent/main.py`

Same pattern as caller agent:

```python
async def entrypoint(ctx: JobContext) -> None:
    room_name = ctx.room.name
    session_id = room_name.replace("voila-test-", "")
    print(f"[ResponderAgent] Job received for session: {session_id}")

    config = Config.from_env()
    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)
    await run_support_agent_with_context(ctx, session_id, config)

if __name__ == "__main__":
    cli.run_app(WorkerOptions(
        entrypoint_fnc=entrypoint,
        agent_name="voila-responder",
    ))
```

#### 3. Create Dockerfiles
**New file:** `agents/caller_agent/Dockerfile`

```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["python", "main.py"]
```

**New file:** `agents/support_agent/Dockerfile` (same content)

#### 4. Create Fly.io Configs
**New file:** `agents/caller_agent/fly.toml`

```toml
app = "voila-caller-worker"
primary_region = "ams"

[build]
  dockerfile = "Dockerfile"

[env]
  LIVEKIT_URL = "wss://voila-app.livekit.cloud"
  VOILA_API_URL = "https://voila.fly.dev"

[http_service]
  auto_stop_machines = false
  min_machines_running = 2

[[vm]]
  cpu_kind = "shared"
  cpus = 1
  memory_mb = 512
```

**New file:** `agents/support_agent/fly.toml`

```toml
app = "voila-responder-worker"
# ... same config
```

### After Workers Are Working

#### 5. Create Dispatch Helper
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

export async function dispatchAgentToRoom(params: DispatchParams) {
  try {
    await roomService.createRoom({
      name: params.roomName,
      metadata: JSON.stringify({
        ...params.metadata,
        dispatchedAgent: params.agentName,
      }),
    });
    console.log(`[Dispatch] Dispatched ${params.agentName} to ${params.roomName}`);
    return { success: true };
  } catch (error) {
    console.error(`[Dispatch] Failed:`, error);
    return { success: false, error: String(error) };
  }
}
```

#### 6. Update Session Manager
**File:** `src/lib/realtime-voice/session-manager.ts`

```typescript
import { dispatchAgentToRoom } from "@/lib/livekit/dispatch";

// Replace spawn calls with dispatch calls:

// OLD:
// const responderSpawnResult = await spawnSupportAgent({...});
// const callerSpawnResult = await spawnCallerAgent({...});

// NEW:
const responderDispatch = await dispatchAgentToRoom({
  roomName,
  agentName: "voila-responder",
  metadata: { sessionId, agentId },
});

if (!responderDispatch.success) {
  return { success: false, error: "Failed to dispatch responder" };
}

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

### Final Phase

#### 7. Deploy Workers to Fly.io
```bash
cd agents/caller_agent
fly launch --name voila-caller-worker
fly secrets set GROQ_API_KEY=xxx FAL_AI_API_KEY=xxx LIVEKIT_API_KEY=xxx LIVEKIT_API_SECRET=xxx
fly deploy

cd ../support_agent
fly launch --name voila-responder-worker
fly secrets set ...
fly deploy
```

**P2 PUSH Order:**
1. Worker patterns + Dockerfiles + fly.toml
2. Dispatch helper + session-manager update
3. Deploy to Fly.io

---

## Person 3 (P3) - Evaluation & UI

**Owns:** Problem 4 (Telemetry) + Voila Score + All UI

### Core Work (No Dependencies)

#### 1. Create Telemetry Schema
**New file:** `src/db/schema/voice-telemetry.ts`

```typescript
import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import { livekitSessions } from "./livekit-sessions";

export interface TurnTelemetry {
  turnIndex: number;
  speaker: "caller" | "agent";
  vadStartMs: number;
  vadEndMs: number;
  sttStartMs: number;
  sttEndMs: number;
  llmStartMs: number;
  llmEndMs: number;
  ttsStartMs: number;
  ttsEndMs: number;
  speechDurationMs: number;
  sttLatencyMs: number;
  llmLatencyMs: number;
  ttsLatencyMs: number;
  totalResponseMs: number;
  transcript: string;
  transcriptConfidence: number;
  responseText: string;
  overlapWithPrevMs: number;
  gapFromPrevMs: number;
}

export interface SessionTelemetry {
  avgResponseMs: number;
  p50ResponseMs: number;
  p95ResponseMs: number;
  totalTurns: number;
  totalOverlapMs: number;
  overlapCount: number;
  avgTranscriptConfidence: number;
  totalDurationMs: number;
}

export const voiceTelemetry = sqliteTable("voice_telemetry", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  sessionId: text("session_id").notNull()
    .references(() => livekitSessions.id, { onDelete: "cascade" }),
  turnTelemetry: text("turn_telemetry", { mode: "json" }).$type<TurnTelemetry[]>().default([]),
  sessionTelemetry: text("session_telemetry", { mode: "json" }).$type<SessionTelemetry | null>().default(null),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
}, (table) => ([
  index("voice_telemetry_session_idx").on(table.sessionId),
]));
```

**Update:** `src/db/schema/index.ts` to export new table
**Run:** `npm run db:push`

#### 2. Create Telemetry API
**New file:** `src/app/api/realtime/telemetry/route.ts`

```typescript
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { voiceTelemetry } from "@/db/schema/voice-telemetry";
import { eq } from "drizzle-orm";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { sessionId, turnTelemetry, sessionTelemetry } = body;

  if (!sessionId) {
    return NextResponse.json({ error: "sessionId required" }, { status: 400 });
  }

  let existing = await db.query.voiceTelemetry.findFirst({
    where: eq(voiceTelemetry.sessionId, sessionId),
  });

  if (!existing) {
    const [created] = await db.insert(voiceTelemetry)
      .values({
        sessionId,
        turnTelemetry: turnTelemetry ? [turnTelemetry] : [],
        sessionTelemetry: sessionTelemetry || null,
      })
      .returning();
    return NextResponse.json({ success: true, id: created.id });
  }

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (turnTelemetry) {
    updates.turnTelemetry = [...(existing.turnTelemetry || []), turnTelemetry];
  }
  if (sessionTelemetry) {
    updates.sessionTelemetry = sessionTelemetry;
  }

  await db.update(voiceTelemetry).set(updates).where(eq(voiceTelemetry.id, existing.id));
  return NextResponse.json({ success: true, id: existing.id });
}

export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("sessionId");
  if (!sessionId) {
    return NextResponse.json({ error: "sessionId required" }, { status: 400 });
  }

  const telemetry = await db.query.voiceTelemetry.findFirst({
    where: eq(voiceTelemetry.sessionId, sessionId),
  });

  if (!telemetry) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(telemetry);
}
```

#### 3. Implement Voila Score Calculator
**New file:** `src/lib/evaluation/voila-score.ts`

```typescript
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

export function calculateSpeedScore(avgResponseMs: number): number {
  return Math.max(0, 100 - avgResponseMs / 20);
}

export function calculateUnderstandingScore(avgConfidence: number): number {
  return avgConfidence * 100;
}

export function calculateNaturalnessScore(totalOverlapMs: number, avgGapMs: number): number {
  const overlapPenalty = Math.min(50, totalOverlapMs / 100);
  const gapPenalty = Math.min(50, Math.abs(avgGapMs - 500) / 20);
  return Math.max(0, 100 - overlapPenalty - gapPenalty);
}

export function calculateVoilaScore(
  sessionTelemetry: SessionTelemetry,
  llmScores: { taskSuccess: number; errorRecovery: number; languageQuality: number; empathy: number }
): VoilaScoreResult {
  const dimensions = {
    speed: calculateSpeedScore(sessionTelemetry.avgResponseMs),
    understanding: calculateUnderstandingScore(sessionTelemetry.avgTranscriptConfidence),
    naturalness: calculateNaturalnessScore(sessionTelemetry.totalOverlapMs, 500),
    taskSuccess: llmScores.taskSuccess * 10,
    errorRecovery: llmScores.errorRecovery * 10,
    languageQuality: llmScores.languageQuality * 10,
    empathy: llmScores.empathy * 10,
  };

  const totalScore =
    0.10 * dimensions.speed +
    0.15 * dimensions.understanding +
    0.15 * dimensions.naturalness +
    0.30 * dimensions.taskSuccess +
    0.10 * dimensions.errorRecovery +
    0.10 * dimensions.languageQuality +
    0.10 * dimensions.empathy;

  const grade = totalScore >= 90 ? "A+" : totalScore >= 80 ? "A" : totalScore >= 70 ? "B" :
                totalScore >= 60 ? "C" : totalScore >= 50 ? "D" : "F";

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
```

#### 4. Create LLM Judge Prompts (Turkish)
**New file:** `src/lib/evaluation/llm-judge-prompts.ts`

```typescript
export const VOILA_JUDGE_PROMPTS = {
  taskSuccess: `
Görevi değerlendir: Temsilci, arayanın hedefini ne kadar iyi gerçekleştirdi? (0-10)
- 10: Hedef mükemmel şekilde gerçekleşti
- 7-9: Hedef küçük sorunlarla gerçekleşti
- 4-6: Hedef kısmen gerçekleşti
- 1-3: Hedef büyük ölçüde başarısız
- 0: Tamamen başarısız

Transkript:
{transcript}

Sadece 0-10 arası bir sayı döndür.
`,

  errorRecovery: `
Hata yönetimini değerlendir: Temsilci yanlış anlamaları ne kadar iyi ele aldı? (0-10)
Transkript: {transcript}
Sadece 0-10 arası bir sayı döndür.
`,

  languageQuality: `
Türkçe kalitesini değerlendir (0-10):
Transkript: {transcript}
Sadece 0-10 arası bir sayı döndür.
`,

  empathy: `
Duygusal zekayı değerlendir (0-10):
Transkript: {transcript}
Sadece 0-10 arası bir sayı döndür.
`,
};
```

### After Backend is Working (P1 & P2 done)

#### 5. Build UI Components

**Score Display:**
```tsx
// src/components/score/voila-score-badge.tsx
export function VoilaScoreBadge({ score, grade }: { score: number; grade: string }) {
  const gradeColors = {
    "A+": "bg-green-500", "A": "bg-green-400", "B": "bg-blue-500",
    "C": "bg-yellow-500", "D": "bg-orange-500", "F": "bg-red-500",
  };

  return (
    <div className="flex items-center gap-4 p-6 rounded-xl bg-card border">
      <div className="text-5xl font-bold">{score}</div>
      <div className={cn("px-4 py-2 rounded-lg text-white text-2xl font-bold", gradeColors[grade])}>
        {grade}
      </div>
    </div>
  );
}

// src/components/score/dimension-bars.tsx
export function DimensionBars({ dimensions }) {
  const items = [
    { label: "Speed", value: dimensions.speed, weight: "10%" },
    { label: "Understanding", value: dimensions.understanding, weight: "15%" },
    { label: "Naturalness", value: dimensions.naturalness, weight: "15%" },
    { label: "Task Success", value: dimensions.taskSuccess, weight: "30%" },
    { label: "Error Recovery", value: dimensions.errorRecovery, weight: "10%" },
    { label: "Language", value: dimensions.languageQuality, weight: "10%" },
    { label: "Empathy", value: dimensions.empathy, weight: "10%" },
  ];

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.label} className="flex items-center gap-4">
          <span className="w-32 text-sm">{item.label}</span>
          <Progress value={item.value} className="flex-1" />
          <span className="w-12 text-sm text-right">{Math.round(item.value)}</span>
        </div>
      ))}
    </div>
  );
}
```

**Telemetry Cards:**
```tsx
// src/components/telemetry/latency-card.tsx
export function LatencyCard({ avgMs, p50Ms, p95Ms, maxMs }) {
  return (
    <Card>
      <CardHeader><CardTitle>Response Latency</CardTitle></CardHeader>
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

// src/components/telemetry/timeline-visualization.tsx
export function Timeline({ turns, totalDurationMs }) {
  return (
    <div className="relative h-16 bg-muted rounded-lg overflow-hidden">
      {turns.map((turn, i) => (
        <div
          key={i}
          className={cn("absolute h-full", turn.speaker === "caller" ? "bg-blue-500" : "bg-green-500")}
          style={{
            left: `${(turn.vadStartMs / totalDurationMs) * 100}%`,
            width: `${(turn.speechDurationMs / totalDurationMs) * 100}%`,
          }}
        />
      ))}
    </div>
  );
}
```

#### 6. Session Detail Page
**File:** `src/app/(dashboard)/sessions/[sessionId]/page.tsx`

Integrate all components into the session detail page.

#### 7. Documentation
**New file:** `docs/voila-benchmark.md`

**P3 PUSH Order:**
1. Telemetry schema + API (CRITICAL - P1 needs this)
2. Voila Score logic + LLM prompts
3. UI components + session page

---

## Progress Tracking

### Phase 1: Core Work (All Parallel)
- [ ] P1: Audio fix tested locally
- [ ] P1: VAD + TurnManager tested locally
- [ ] P2: Worker patterns tested locally
- [ ] P3: Telemetry API tested locally
- [ ] P3: Voila Score logic tested

### Phase 2: Checkpoints
- [ ] **CHECKPOINT 1:** P3 pushed Telemetry API → P1 unblocked
- [ ] **CHECKPOINT 2:** P1 pushed Audio/VAD/TurnManager → conversations testable
- [ ] **CHECKPOINT 3:** P2 pushed Worker Patterns → dispatch buildable

### Phase 3: Integration
- [ ] **CHECKPOINT 4:** P2 pushed Dispatch + Session Manager → full flow works
- [ ] **CHECKPOINT 5:** P3 pushed Voila Score + UI → demo ready
- [ ] **CHECKPOINT 6:** P2 deployed to Fly.io → production ready

### Final Verification
- [ ] Startup time < 3 seconds
- [ ] No overlapping speech
- [ ] Saved audio plays correctly
- [ ] Telemetry data flows to UI
- [ ] Voila Score calculates correctly
- [ ] UI displays all metrics

---

## Git Workflow

```
main
├── feat/p1-audio-vad-turnmanager    (P1 core work)
├── feat/p2-worker-pattern           (P2 core work)
├── feat/p3-telemetry-voila-score    (P3 core work - PUSH FIRST)
├── feat/p1-telemetry-reporting      (P1 after P3)
├── feat/p2-dispatch                 (P2 after workers work)
└── feat/p3-ui                       (P3 after all backend works)
```

### Communication Protocol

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

# Architecture Details

Deep-dive documentation for Voila's architecture. Reference this when working on specific pipelines.

## LLM Providers and Models

`src/lib/llm/client.ts` routes to three providers based on model ID prefix. `src/lib/llm/models.ts` defines available models.

- **Default agent model:** `gemini-2.0-flash`
- **Caller simulation model:** `llama-3.1-8b-instant` (Groq)
- **Judge model:** `llama-3.3-70b-versatile` (Groq)

## Simulation Pipeline

`POST /api/runs/[runId]/execute` triggers a fire-and-forget background job. For each scenario:

1. **Simulation** (`src/lib/simulation/engine.ts`) — Caller persona (Groq) converses with the agent's model. Stops on `[CONVERSATION_END]` marker, max turns, or error.
2. **Evaluation** (`src/lib/evaluation/engine.ts`) — Judge evaluates transcript on every metric in parallel. Scores normalized to 0-10 scale.
3. **Pass/fail** — passes if normalized average >= 6.

Frontend polls `/api/runs/[runId]/progress` every 2 seconds.

## Realtime Voice Pipeline

Live voice conversations between a test caller agent and a support agent (under test) via LiveKit rooms.

**Flow:** `POST /api/realtime/sessions/create` → agents spawn → conversation → `POST /api/realtime/sessions/[id]/stop` → evaluation

1. **Session creation** (`src/lib/realtime-voice/session-manager.ts`) — Creates LiveKit room, generates tokens, spawns both Python agents as child processes.
2. **Caller agent** (`agents/caller_agent/`) — Fetches scenario from API, uses Groq LLM (`llama-3.1-8b-instant`) for responses, Freya TTS for speech, Freya STT for transcription. Reports transcript turns to `/api/realtime/agent/transcript`.
3. **Support agent** (`agents/support_agent/`) — Fetches config from API, uses Groq LLM for responses, Freya TTS for speech, Freya STT for transcription. Acts as the agent under test.
4. **Audio transport** — Both agents use 48kHz mono int16 AudioSource. TTS output (24kHz) is resampled to 48kHz with 20ms frames (960 samples) before publishing.
5. **Evaluation** (`src/lib/realtime-voice/processor.ts`) — Post-conversation LLM-as-judge scoring (content metrics).

**Key services:**
- **Freya TTS** (`fal.ai`): `freya-mypsdi253hbk/freya-tts/stream` — SSE streaming, returns base64-encoded raw PCM chunks (no WAV header)
- **Freya STT** (`fal.ai`): `freya-mypsdi253hbk/freya-stt/audio/transcriptions` — Whisper-based, Turkish language
- **LiveKit**: WebRTC rooms for audio transport between agents

**Orchestration** (`src/lib/realtime-voice/orchestrator-service.ts`) — Health monitoring (5s interval), auto-restart on caller disconnect, `RESPONDER_READY` handshake via data channel.

Status polled via `GET /api/realtime/sessions/[id]/status` or SSE via `GET /api/realtime/sessions/[id]/events`.

## Audio Upload Pipeline

`POST /api/audio/upload` → `POST /api/audio/[id]/speakers` → `POST /api/audio/[id]/process`

1. **Upload** — File saved to `uploads/`, record created in `audioUploads` table.
2. **Speaker analysis** — Deepgram Nova 2 transcribes with diarization. Returns per-speaker stats and suggested caller/agent mapping.
3. **Processing** (fire-and-forget) — Extracts audio features (latency, speech rate, overlaps), converts to transcript, evaluates content + voice metrics, saves conversation.

Status polled via `GET /api/audio/[id]/status`.

## Conversation Import (Ingest) Pipeline

`POST /api/ingest` accepts external conversation transcripts for evaluation.

- Requires `agentId` and `transcript` (array of `{role, content}` turns). Optional `metadata.externalId` for duplicate detection, optional `evaluate` flag (defaults to true).
- Auth via `Authorization: Bearer <key>` or `X-API-Key` header, validated against `INGEST_API_KEY`. If env var is unset, auth is skipped.
- Evaluation is fire-and-forget (content metrics only, no voice metrics).
- Poll status via `GET /api/ingest/[conversationId]`.

## Evaluation Metrics

Two categories, evaluated in parallel:
- **Content metrics** (4 default): Task Completion, Instruction Following, Conversation Naturalness, Hallucination Detection
- **Voice metrics** (4 default, only when audioFeatures present): Response Latency, Speech Naturalness, Turn-Taking Quality, Voice Consistency

Voice metrics use `buildVoiceJudgePrompt()` which injects audio feature data (latency, speech rate, silence ratio, overlaps) into the judge prompt.

## Data Model

```
agents ─1:N─ testRuns ─M:N─ scenarios
                │              (via testRunScenarios)
                ├─1:N─ conversations ─1:1─ evaluations ─1:N─ evaluationScores
                                │
audioUploads ─1:1─ conversations (source: "upload", testRunId/scenarioId nullable)

experiments ─M:N─ testRuns (via experimentRuns)
```

Schema: Drizzle ORM + SQLite via LibSQL. Tables in `src/db/schema/`, relations in `relations.ts`. Conversations have a `source` field: `"simulation"` (default), `"upload"`, or `"import"`.

## API Routes

### Simulation
- `POST /api/runs/[runId]/execute` — Trigger simulation run (fire-and-forget)
- `GET /api/runs/[runId]/progress` — Poll run status

### Realtime Voice
- `POST /api/realtime/sessions/create` — Create session, spawn agents
- `POST /api/realtime/sessions/[id]/start` — Mark session connecting
- `POST /api/realtime/sessions/[id]/stop` — End session, trigger evaluation
- `GET /api/realtime/sessions/[id]/status` — Poll session state + transcript
- `GET /api/realtime/sessions/[id]/health` — Check both agents connected
- `GET /api/realtime/sessions/[id]/events` — SSE stream of updates
- `GET /api/realtime/agent/config` — Fetch agent config (called by support agent)
- `GET /api/realtime/agent/scenario` — Fetch scenario data (called by caller agent)
- `POST /api/realtime/agent/transcript` — Append turn to transcript

### Audio Upload
- `POST /api/audio/upload` — Upload audio file
- `POST /api/audio/[id]/speakers` — Analyze speakers (Deepgram)
- `POST /api/audio/[id]/process` — Process audio (fire-and-forget)
- `GET /api/audio/[id]/status` — Poll audio processing status
- `GET /api/audio/[id]/file` — Serve audio file

### Import
- `POST /api/ingest` — Import external conversation
- `GET /api/ingest/[conversationId]` — Poll import status

### Scenario Generation
- `GET /api/adversarial/generate` — Get adversarial categories and persona counts
- `POST /api/adversarial/generate` — Generate adversarial scenarios from personas/categories
- `GET /api/generation/generate` — Get AI generation metadata (scenario types, cost estimates)
- `POST /api/generation/generate` — Generate scenarios with AI (5 types, 4 complexity levels)

### Dev Testing
- `POST /api/test/seed` — Seed sample data
- `POST /api/test/seed-pipeline` — Seed + run pipeline
- `POST /api/test/seed-adversarial` — Seed adversarial test data
- `POST /api/test/seed-ai-generation` — Seed AI-generated scenarios
- `POST /api/test/demo` — Load demo data
- `POST /api/test/reset` — Delete all data

## Python Agents Setup

```bash
# Caller agent (requires Python 3.11 for livekit-agents)
cd agents/caller_agent && python3.11 -m venv venv && source venv/bin/activate
pip install -r requirements.txt

# Support agent
cd agents/support_agent && python3.11 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
```

Set `CALLER_AGENT_PYTHON` and `SUPPORT_AGENT_PYTHON` in `.env.local` to the venv python paths.

## Environment Variables

| Variable | Required | Purpose |
|---|---|---|
| `GOOGLE_API_KEY` | Yes (or another LLM key) | Gemini models (default agent model) |
| `GROQ_API_KEY` | Recommended | Llama/Gemma models (caller simulation, evaluation judging, realtime agents) |
| `OPENAI_API_KEY` | Optional | GPT-4o models |
| `FAL_AI_API_KEY` | For realtime voice | Freya TTS and STT |
| `DEEPGRAM_API_KEY` | For audio upload | Audio transcription + diarization |
| `LIVEKIT_URL` | For realtime voice | LiveKit server WebSocket URL |
| `LIVEKIT_API_KEY` | For realtime voice | LiveKit API key |
| `LIVEKIT_API_SECRET` | For realtime voice | LiveKit API secret |
| `CALLER_AGENT_PYTHON` | No | Path to caller agent Python binary |
| `SUPPORT_AGENT_PYTHON` | No | Path to support agent Python binary |
| `INGEST_API_KEY` | No | API key for `/api/ingest` endpoint auth |
| `DATABASE_URL` | No | SQLite file path (defaults to `file:./sqlite.db`) |
| `NEXT_PUBLIC_SHOW_TEST_FAB` | No | Set `"true"` to enable dev testing FAB |

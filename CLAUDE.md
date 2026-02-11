# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev              # Start dev server (Next.js 16, http://localhost:3000)
npm run build            # Production build — use to verify no type/build errors
npm run lint             # ESLint (flat config, extends next/core-web-vitals + typescript)
npm run db:push          # Apply schema changes to SQLite
npm run db:generate      # Generate Drizzle migration files
npm run db:migrate       # Run pending migrations
npm run db:seed          # Seed default evaluation metrics (4 content + 4 voice)
npm run db:studio        # Open Drizzle Studio (DB browser)
```

### Python agents

```bash
# Caller agent (requires Python 3.11 for livekit-agents)
cd agents/caller_agent && python3.11 -m venv venv && source venv/bin/activate
pip install -r requirements.txt

# Support agent
cd agents/support_agent && python3.11 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
```

Set `CALLER_AGENT_PYTHON` and `SUPPORT_AGENT_PYTHON` in `.env.local` to the venv python paths (e.g. `agents/caller_agent/venv/bin/python3`). If unset, defaults to system `python3`.

No test runner is configured. The Test FAB (`NEXT_PUBLIC_SHOW_TEST_FAB=true`) provides manual integration testing: seed data, run pipeline, reset DB.

## Environment

At least one LLM API key is required. Database defaults to `file:./sqlite.db`.

| Variable | Required | Purpose |
|---|---|---|
| `GOOGLE_API_KEY` | Yes (or another LLM key) | Gemini models (default agent model) |
| `GROQ_API_KEY` | Recommended | Llama/Gemma models (caller simulation, evaluation judging, realtime agents) |
| `OPENAI_API_KEY` | Optional | GPT-4o models |
| `FAL_AI_API_KEY` | For realtime voice | Freya TTS (speech synthesis) and Freya STT (speech recognition) |
| `DEEPGRAM_API_KEY` | For audio upload | Audio transcription + diarization (audio upload pipeline only) |
| `LIVEKIT_URL` | For realtime voice | LiveKit server WebSocket URL |
| `LIVEKIT_API_KEY` | For realtime voice | LiveKit API key |
| `LIVEKIT_API_SECRET` | For realtime voice | LiveKit API secret |
| `CALLER_AGENT_PYTHON` | No | Path to caller agent Python binary (defaults to `python3`) |
| `SUPPORT_AGENT_PYTHON` | No | Path to support agent Python binary (defaults to `python3`) |
| `INGEST_API_KEY` | No | API key for `/api/ingest` endpoint auth (open if unset) |
| `DATABASE_URL` | No (defaults) | SQLite file path |
| `NEXT_PUBLIC_SHOW_TEST_FAB` | No | Set `"true"` to enable dev testing FAB |

## Architecture

Voila is an AI agent testing platform with three modes: **simulated conversations** (auto-generated multi-turn text dialogs), **realtime voice** (live voice conversations via LiveKit), and **uploaded audio** (real call recordings transcribed via Deepgram). All are evaluated using LLM-as-judge scoring.

**Language:** All realtime voice conversations are in **Turkish**. Agent prompts and caller personas are written in Turkish.

### LLM providers and models

`src/lib/llm/client.ts` routes to three providers based on model ID prefix. `src/lib/llm/models.ts` defines available models.

- **Default agent model:** `gemini-2.0-flash`
- **Caller simulation model:** `llama-3.1-8b-instant` (Groq)
- **Judge model:** `llama-3.3-70b-versatile` (Groq)

### Simulation pipeline

`POST /api/runs/[runId]/execute` triggers a fire-and-forget background job. For each scenario:

1. **Simulation** (`src/lib/simulation/engine.ts`) — Caller persona (Groq) converses with the agent's model. Stops on `[CONVERSATION_END]` marker, max turns, or error.
2. **Evaluation** (`src/lib/evaluation/engine.ts`) — Judge evaluates transcript on every metric in parallel. Scores normalized to 0-10 scale.
3. **Pass/fail** — passes if normalized average >= 6.

Frontend polls `/api/runs/[runId]/progress` every 2 seconds.

### Realtime voice pipeline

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

### Audio upload pipeline

`POST /api/audio/upload` → `POST /api/audio/[id]/speakers` → `POST /api/audio/[id]/process`

1. **Upload** — File saved to `uploads/`, record created in `audioUploads` table.
2. **Speaker analysis** — Deepgram Nova 2 transcribes with diarization. Returns per-speaker stats and suggested caller/agent mapping.
3. **Processing** (fire-and-forget) — Extracts audio features (latency, speech rate, overlaps), converts to transcript, evaluates content + voice metrics, saves conversation.

Status polled via `GET /api/audio/[id]/status`.

### Conversation import (ingest) pipeline

`POST /api/ingest` accepts external conversation transcripts for evaluation.

- Requires `agentId` and `transcript` (array of `{role, content}` turns). Optional `metadata.externalId` for duplicate detection, optional `evaluate` flag (defaults to true).
- Auth via `Authorization: Bearer <key>` or `X-API-Key` header, validated against `INGEST_API_KEY`. If env var is unset, auth is skipped.
- Evaluation is fire-and-forget (content metrics only, no voice metrics).
- Poll status via `GET /api/ingest/[conversationId]`.

### Evaluation metrics

Two categories, evaluated in parallel:
- **Content metrics** (4 default): Task Completion, Instruction Following, Conversation Naturalness, Hallucination Detection
- **Voice metrics** (4 default, only when audioFeatures present): Response Latency, Speech Naturalness, Turn-Taking Quality, Voice Consistency

Voice metrics use `buildVoiceJudgePrompt()` which injects audio feature data (latency, speech rate, silence ratio, overlaps) into the judge prompt.

### Data model

```
agents ─1:N─ testRuns ─M:N─ scenarios
                │              (via testRunScenarios)
                ├─1:N─ conversations ─1:1─ evaluations ─1:N─ evaluationScores
                                │
audioUploads ─1:1─ conversations (source: "upload", testRunId/scenarioId nullable)

experiments ─M:N─ testRuns (via experimentRuns)
```

Schema: Drizzle ORM + SQLite via LibSQL. Tables in `src/db/schema/`, relations in `relations.ts`. Conversations have a `source` field: `"simulation"` (default), `"upload"`, or `"import"`.

### Server actions vs API routes

- **CRUD operations** use Next.js Server Actions (`actions.ts` files under `src/app/(dashboard)/`)
- **Long-running jobs, polling, external APIs** use API routes (`src/app/api/`)

API routes:
```
# Simulation
/api/runs/[runId]/execute      POST  Trigger simulation run (fire-and-forget)
/api/runs/[runId]/progress     GET   Poll run status

# Realtime voice
/api/realtime/sessions/create          POST  Create session, spawn agents
/api/realtime/sessions/[id]/start      POST  Mark session connecting
/api/realtime/sessions/[id]/stop       POST  End session, trigger evaluation
/api/realtime/sessions/[id]/status     GET   Poll session state + transcript
/api/realtime/sessions/[id]/health     GET   Check both agents connected
/api/realtime/sessions/[id]/events     GET   SSE stream of updates
/api/realtime/agent/config             GET   Fetch agent config (called by support agent)
/api/realtime/agent/scenario           GET   Fetch scenario data (called by caller agent)
/api/realtime/agent/transcript         POST  Append turn to transcript

# Audio upload
/api/audio/upload              POST  Upload audio file
/api/audio/[id]/speakers       POST  Analyze speakers (Deepgram)
/api/audio/[id]/process        POST  Process audio (fire-and-forget)
/api/audio/[id]/status         GET   Poll audio processing status
/api/audio/[id]/file           GET   Serve audio file

# Import
/api/ingest                    POST  Import external conversation
/api/ingest/[conversationId]   GET   Poll import status

# Scenario generation
/api/adversarial/generate      GET   Get adversarial categories and persona counts
/api/adversarial/generate      POST  Generate adversarial scenarios from personas/categories
/api/generation/generate       GET   Get AI generation metadata (scenario types, cost estimates)
/api/generation/generate       POST  Generate scenarios with AI (5 types, 4 complexity levels)

# Dev testing
/api/test/seed                 POST  Seed sample data (dev only)
/api/test/seed-pipeline        POST  Seed + run pipeline (dev only)
/api/test/seed-adversarial     POST  Seed adversarial test data (dev only)
/api/test/seed-ai-generation   POST  Seed AI-generated scenarios (dev only)
/api/test/demo                 POST  Load demo data (dev only)
/api/test/reset                POST  Delete all data (dev only)
```

### Path alias

`@/*` maps to `./src/*` (single alias).

### UI patterns

- Radix UI primitives in `src/components/ui/` (shadcn/ui "new-york" style)
- Forms use React Hook Form + Zod schemas from `src/types/index.ts`
- Tailwind CSS v4 with oklch CSS variables for theming
- `cn()` utility in `src/lib/utils.ts` for class merging
- Sonner for toast notifications
- Dashboard layout uses `SidebarProvider` + `AppSidebar` from `src/components/layout/`

### Key domain modules

| Directory | Purpose |
|---|---|
| `src/lib/simulation/` | Conversation simulation engine, caller prompt builder, cost tracking |
| `src/lib/evaluation/` | LLM-as-judge engine, judge/voice-judge prompt builders, default metric definitions |
| `src/lib/adversarial/` | Adversarial persona library (15 personas, 8 categories), scenario generator (Phase 3, Feature #11) |
| `src/lib/scenario-generation/` | AI-powered scenario generation (LLM prompt builder, parser, validator, diversity checker) (Phase 3, Feature #10) |
| `src/lib/llm/` | Multi-provider LLM client (OpenAI, Google, Groq), model definitions, cost tables |
| `src/lib/audio/` | Deepgram client, audio feature extraction, speaker mapping, file handler |
| `src/lib/statistics/` | Welch's t-test for regression detection in experiment comparisons |
| `src/lib/auth/` | API key validation for ingest endpoints (not middleware-based) |
| `src/db/seed.ts` | Seeds 8 default metrics (4 content + 4 voice) |

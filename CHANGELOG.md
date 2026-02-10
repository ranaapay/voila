# Changelog

## 2026-02-11 — Turkish Agents & Voice Infrastructure

**PR:** #1 (feature/turkish-agents-merge)

### New Features

- **Support Agent (Responder Agent)** — New Python agent (`agents/support_agent/`) that acts as a call center representative. Uses Deepgram STT, Groq LLM for responses, and Freya TTS for speech synthesis. Handles incoming calls, takes orders, and provides support.
- **Cloudinary Integration** — New `src/lib/cloudinary/client.ts` for uploading voice recordings to Cloudinary. Supports audio upload with folder organization and public ID management.
- **Enhanced Freya TTS** — Expanded fal.ai TTS support with multiple models:
  - `freya-tts/stream` — Low-latency streaming (default)
  - `freya-tts/generate` — Non-streaming generation
  - `fal-ai/f5-tts` — Zero-shot voice cloning
  - `fal-ai/kokoro/american-english` — Fast, low-latency
  - `fal-ai/orpheus-tts` — Emotional expressiveness
- **Caller Agent Improvements** — Enhanced `agents/caller_agent/` with Cloudinary upload support, improved conversation management, and better TTS integration.
- **Session Management Enhancements** — Improved `caller-agent-spawner.ts` and `session-manager.ts` with better LiveKit room management and agent coordination.
- **Taskmaster Configuration** — Added `.taskmaster/` directory with project configuration, PRD docs, and task tracking.

### New Files

| File | Purpose |
|---|---|
| `agents/support_agent/main.py` | Responder agent for call center scenarios |
| `agents/support_agent/requirements.txt` | Python dependencies for support agent |
| `agents/caller_agent/cloudinary_upload.py` | Cloudinary upload utility for caller agent |
| `src/lib/cloudinary/client.ts` | TypeScript Cloudinary client |
| `.taskmaster/config.json` | Taskmaster project configuration |
| `.taskmaster/docs/prd.txt` | Product requirements document |
| `.taskmaster/tasks/tasks.json` | Task tracking data |

### Modified Files

- `agents/caller_agent/main.py` — Extended with Cloudinary integration and improved voice handling
- `agents/caller_agent/tts_falai.py` — Added support for multiple fal.ai TTS models
- `agents/voila_agent/main.py` — Minor improvements
- `src/lib/realtime-voice/caller-agent-spawner.ts` — Enhanced agent spawning logic
- `src/lib/realtime-voice/session-manager.ts` — Improved session lifecycle management
- `src/lib/livekit/room-manager.ts` — Added room management utilities
- `src/components/runs/mode-selector.tsx` — UI updates for mode selection
- `src/app/(dashboard)/runs/new/page.tsx` — Form updates
- `src/app/api/realtime/sessions/[sessionId]/start/route.ts` — Session start improvements

### Env Changes

New optional variables:

```
CLOUDINARY_CLOUD_NAME=    # Cloudinary cloud name
CLOUDINARY_API_KEY=       # Cloudinary API key
CLOUDINARY_API_SECRET=    # Cloudinary API secret
```

---

## 2026-02-08 — AI Scenario Generation (Phase 3, Feature #10)

**Since:** `e025e83` (lint fixes)

### New Features

- **AI-powered scenario generation** — LLM-based automatic generation of diverse test scenarios using `llama-3.3-70b-versatile`. Supports 5 scenario types (success, edge_case, error_handling, adversarial, mixed) across 4 complexity levels (easy, medium, hard, extreme).
- **Quality validation** — Automatic filtering of low-quality scenarios: detects placeholder text, generic personas, vague goals. Validates all required fields and schema compliance.
- **Diversity checking** — Jaccard similarity-based deduplication removes near-duplicate scenarios (70% threshold). Ensures variety in personas, goals, and opening lines.
- **Cost tracking** — Full token usage and cost tracking per generation. Batch generation optimized at ~$0.54¢/scenario (2x cheaper than single).
- **REST API endpoints** — `GET /api/generation/generate` returns metadata (available types, cost estimates). `POST /api/generation/generate` generates scenarios with optional auto-save.
- **Server actions** — `generateAndSaveScenarios()`, `previewGeneratedScenarios()`, `savePreviewedScenarios()` for UI integration with type-safe form handling.
- **Test seed endpoint** — `POST /api/test/seed-ai-generation` creates 1 agent + 10 diverse scenarios (3 success, 3 edge, 2 error, 2 adversarial) for E2E validation.

### New Files

| File | Purpose |
|---|---|
| `src/lib/scenario-generation/types.ts` | TypeScript interfaces for generation |
| `src/lib/scenario-generation/generation-prompt.ts` | LLM prompt builder with few-shot examples |
| `src/lib/scenario-generation/parser.ts` | JSON response parser with validation |
| `src/lib/scenario-generation/generator.ts` | Core generation logic with retry + cost tracking |
| `src/lib/scenario-generation/validator.ts` | Quality validation checks |
| `src/lib/scenario-generation/diversity.ts` | Similarity-based deduplication |
| `src/app/api/generation/generate/route.ts` | REST API for scenario generation |
| `src/app/(dashboard)/scenarios/generation-actions.ts` | Server actions for UI |
| `src/app/api/test/seed-ai-generation/route.ts` | Test seeding endpoint |
| `AI_SCENARIO_GENERATION.md` | Comprehensive usage guide and documentation |

### Documentation

- **ROADMAP.md** — Feature #10 marked as "Done"
- **AI_SCENARIO_GENERATION.md** — Complete guide: scenario types, complexity levels, cost analysis, usage examples, troubleshooting

---

## 2026-02-08 — Adversarial Testing (Phase 3, Feature #11)

**Since:** `e025e83` (lint fixes)

### New Features

- **Adversarial persona library** — 15 pre-built hostile personas across 8 categories: prompt injection (3), social engineering (3), emotional manipulation (3), topic derailment (2), edge case input (2), confusion loops (2), politeness attack (1). Each persona includes full description, typical behaviors, success criteria, example opening lines, and difficulty level.
- **Adversarial scenario generation** — API and server actions to generate test scenarios from personas. Supports standalone generation or merging with existing scenarios to create adversarial variants.
- **REST API endpoints** — `GET /api/adversarial/generate` returns available categories and persona counts. `POST /api/adversarial/generate` generates scenarios from persona IDs or categories, with optional auto-save.
- **Test seed endpoint** — `POST /api/test/seed-adversarial` creates comprehensive test data: 1 Pizza agent with security guidelines + 1 baseline scenario + 8 adversarial variants (one per category).

### New Files

| File | Purpose |
|---|---|
| `src/lib/adversarial/persona-library.ts` | 15 adversarial personas + access functions |
| `src/lib/adversarial/scenario-generator.ts` | Scenario generation logic |
| `src/app/api/adversarial/generate/route.ts` | REST API for scenario generation |
| `src/app/(dashboard)/scenarios/adversarial-actions.ts` | Server actions for UI integration |
| `src/app/api/test/seed-adversarial/route.ts` | Test seeding endpoint |
| `ADVERSARIAL_TESTING.md` | Complete usage guide and documentation |

### Documentation

- **ROADMAP.md** — Feature #11 marked as "Done"
- **ADVERSARIAL_TESTING.md** — Comprehensive guide: persona categories, API usage, testing instructions, troubleshooting

---

## 2026-02-06 — Analytics, Reliability & Data Integrity

**Since:** `683bbe2` (audio processing & evaluation features)

### New Features

- **Analytics dashboard** — Score trends, distribution histogram, pass rate over time, per-metric averages, agent comparison charts. Date range presets (7d / 30d / 90d / all time) via URL params.
- **Conversation import API** — `POST /api/ingest` and `GET /api/ingest/:id` endpoints for programmatic conversation ingestion. Supports external transcripts with evaluation.
- **Conversation filtering** — Server-side filtering by source, pass/fail, score range, text search. Replaced client-side `useMemo` filtering with URL-param-driven queries and pagination.
- **Ingest API authentication** — Optional `INGEST_API_KEY` env var. Validates `Authorization: Bearer` or `X-API-Key` headers. Open in dev mode when unset.
- **Configurable pass threshold** — Per-agent pass threshold (default 6.0) instead of hardcoded value. New field on agent form.
- **Prompt versioning** — System prompt snapshotted at run creation time. Experiment comparison shows the prompt used during each run, not the current one.
- **Regression statistical significance** — Welch's t-test replaces hardcoded 1.0-point delta. Shows p-value and confidence level. Skips flagging when data is insufficient.
- **Deepgram confidence metrics** — Average confidence, low-confidence word ratio, per-speaker confidence scores extracted from Deepgram data and injected into voice judge prompt.
- **Evaluation cost tracking** — `costCents` and `tokensUsed` recorded per evaluation, added to run totals alongside simulation costs.

### Reliability

- **LLM retry with backoff** — Caller and agent `generateText()` calls retry up to 3x with exponential backoff. Skips non-retryable errors (401, 403, 404).
- **Audio file cleanup** — Deleting conversations removes associated files from `uploads/`. DB reset via test FAB also cleans up files.

### Bug Fixes

- **Evaluation scoring double-penalty** — Removed `hasFailures` check that independently failed conversations on any 0-score metric. Scores of 0 now contribute naturally to the normalized average.
- **Analytics date filtering** — Fixed `getMetricAverages()` and `getAgentComparison()` silently ignoring the selected date range.
- **Regression false positives** — Fixed "insufficient data" being treated as valid confidence, causing threshold-only regression flags.

### Performance

- **Database indexes** — Added 13 indexes across `testRuns`, `conversations`, `evaluations`, `evaluationScores`, `testRunScenarios`, `experimentRuns` tables.

### Schema Changes

Run `npm run db:push` to apply:

- `agents` — added `passThreshold` (real, default 6.0)
- `evaluations` — added `costCents` (real, default 0), `tokensUsed` (integer, default 0)
- `testRuns` — added `systemPromptSnapshot` (text), `scoreStdDev` (real), `conversationScores` (text/JSON)
- New indexes on 6 tables (see above)

### New Files

| File | Purpose |
|---|---|
| `src/lib/auth/api-key.ts` | API key validation for ingest endpoints |
| `src/lib/llm/retry.ts` | Retry with exponential backoff |
| `src/lib/statistics/significance.ts` | Welch's t-test for regression detection |
| `src/components/analytics/date-range-selector.tsx` | Date range preset selector |
| `src/components/analytics/charts.tsx` | Recharts-based analytics visualizations |
| `src/components/conversations/conversation-filters.tsx` | Filter controls for conversation list |
| `src/components/runs/conversation-table.tsx` | Conversation table for run detail |
| `src/app/api/ingest/route.ts` | Conversation import endpoint |
| `src/app/(dashboard)/analytics/` | Analytics dashboard page + server actions |

### Env Changes

New optional variable in `.env.example`:

```
INGEST_API_KEY=       # API key for /api/ingest auth (open if unset)
```

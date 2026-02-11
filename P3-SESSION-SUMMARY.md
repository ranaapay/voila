# P3 Session Summary: Telemetry, Voila Score & UI

**Branch:** `P3`
**Date:** 2026-02-11
**Scope:** Problem 4 (Telemetry) + Voila Score + UI Components

---

## What We Built

Implemented the complete P3 pipeline: agents report per-turn telemetry via API, the processor aggregates it into a session summary, an LLM judge (Turkish) scores 4 qualitative dimensions, and the **Voila Score** (0-100, 7 weighted dimensions) is calculated and displayed on the conversation detail page.

### Voila Score Formula

```
VoilaScore =
  0.10 * Speed (auto)           +
  0.15 * Understanding (auto)   +
  0.15 * Naturalness (auto)     +
  0.30 * Task Success (LLM)     +
  0.10 * Error Recovery (LLM)   +
  0.10 * Language Quality (LLM) +
  0.10 * Empathy (LLM)
```

Grades: A+ (90-100), A (80-89), B (70-79), C (60-69), D (50-59), F (0-49)

---

## Files Created (12)

| File | Purpose |
|------|---------|
| `vitest.config.ts` | Vitest test framework config with `@/` path alias |
| `src/db/schema/voice-telemetry.ts` | `voice_telemetry` table + `TurnTelemetry` / `SessionTelemetry` interfaces |
| `src/app/api/realtime/telemetry/route.ts` | `POST` (append turns) + `GET` (fetch) telemetry API |
| `src/lib/evaluation/voila-score.ts` | Score calculator: speed, understanding, naturalness, session summary, weighted composite |
| `src/lib/evaluation/llm-judge-prompts.ts` | 4 Turkish LLM judge prompts + `runVoilaJudge()` runner |
| `src/lib/evaluation/__tests__/voila-score.test.ts` | 30 unit tests for score logic |
| `src/lib/evaluation/__tests__/llm-judge-prompts.test.ts` | 13 unit tests for prompt rendering + score parsing |
| `src/components/score/voila-score-badge.tsx` | Score number + colored grade badge (A+ green, F red) |
| `src/components/score/dimension-bars.tsx` | 7 horizontal progress bars with labels and weights |
| `src/components/telemetry/latency-card.tsx` | 4-stat card: avg / p50 / p95 / max response latency |
| `src/components/telemetry/timeline-visualization.tsx` | Horizontal timeline with blue (caller) / green (agent) segments |

## Files Modified (5)

| File | Change |
|------|--------|
| `package.json` | Added `"test"` and `"test:watch"` scripts, `vitest` dev dependency |
| `src/db/schema/index.ts` | Added `voice-telemetry` export |
| `src/db/schema/relations.ts` | Added `voiceTelemetryRelations` + linked to `livekitSessions` |
| `src/lib/realtime-voice/processor.ts` | Added Voila Score calculation block after existing evaluation (lines 217-266) |
| `src/app/(dashboard)/conversations/[conversationId]/page.tsx` | Added telemetry fetch + conditional Voila Score / latency / timeline UI |

---

## Test Results

```
43 tests passing (2 test files)
  - voila-score.test.ts:        30 tests
  - llm-judge-prompts.test.ts:  13 tests
```

## API Endpoints

### POST /api/realtime/telemetry
```json
{
  "sessionId": "uuid",
  "turnTelemetry": { "turnIndex": 0, "speaker": "caller", ... },
  "sessionTelemetry": { "avgResponseMs": 450, ... }
}
// Response: { "success": true, "id": "uuid" }
```

### GET /api/realtime/telemetry?sessionId=xxx
Returns full telemetry record or 404.

---

## Architecture

```
Python Agents                    Next.js Backend                 UI
─────────────                    ───────────────                 ──
                    POST /api/realtime/telemetry
  Per-turn data  ──────────────────────────►  voice_telemetry table
                                                      │
                                                      ▼
                                              processCompletedSession()
                                                      │
                                    ┌─────────────────┼─────────────────┐
                                    ▼                 ▼                 ▼
                            calculateSession    runVoilaJudge     existing
                            Summary()           (4 Turkish         evaluation
                                    │            prompts)           engine
                                    ▼                 │
                              SessionTelemetry        ▼
                                    │           LLMJudgeScores
                                    │                 │
                                    └────────┬────────┘
                                             ▼
                                    calculateVoilaScore()
                                             │
                                             ▼
                                    VoilaScoreResult
                                    (overall + grade + breakdown)
                                             │
                                             ▼
                              Conversation Detail Page
                              ┌──────────────────────────┐
                              │  [85] [A]  Score Badge    │
                              │  ████████░░ Speed     80  │
                              │  █████████░ Task      90  │
                              │  ...                      │
                              │  Avg: 450ms  P95: 800ms   │
                              │  ▓▓░░▓▓▓░░▓▓ Timeline    │
                              └──────────────────────────┘
```

---

## Bug Fixed During Review

**LLM Score Scale Mismatch:** `runVoilaJudge()` returns scores on a 0-10 scale, but `calculateVoilaScore()` expects 0-100. Fixed in `processor.ts` by multiplying LLM scores by 10 before passing to the calculator (line 244-250).

---

## Checkpoints

- **CHECKPOINT 1 (Tasks 0-2):** Telemetry API is live. P1 can now add telemetry reporting to Python agents.
- **CHECKPOINT 5 (Tasks 3-7):** Voila Score + UI complete. Ready for demo once real telemetry data flows in.

## Execution Stats

8 tasks executed by an agent team with up to 3 agents running in parallel:

| Wave | Tasks | Agents |
|------|-------|--------|
| 1 | Vitest setup + Schema | 2 parallel |
| 2 | API routes + Score calculator + LLM prompts | 3 parallel |
| 3 | Processor integration | 1 |
| 4 | UI components | 1 |
| 5 | Page integration | 1 |

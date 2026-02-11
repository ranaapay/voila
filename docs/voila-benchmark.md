# Voila Benchmark

A standardized way to evaluate voice AI agents. Voila runs automated conversations with various test scenarios and generates a **Voila Score** - a single number (0-100) representing the agent's overall quality.

## Voila Score

The Voila Score combines 7 dimensions of voice AI quality into a single composite metric. Three dimensions are calculated automatically from telemetry data, and four are rated by an LLM judge evaluating the Turkish conversation transcript.

### Formula

```
VoilaScore =
  0.10 * Speed           +   (auto)
  0.15 * Understanding   +   (auto)
  0.15 * Naturalness     +   (auto)
  0.30 * Task Success    +   (LLM judge)
  0.10 * Error Recovery   +   (LLM judge)
  0.10 * Language Quality +   (LLM judge)
  0.10 * Empathy              (LLM judge)
```

### Dimensions

| # | Dimension | Weight | Source | What It Measures |
|---|-----------|--------|--------|------------------|
| 1 | Speed | 10% | Auto | Response latency (0ms = 100, 2000ms = 0) |
| 2 | Understanding | 15% | Auto | STT transcript confidence (0-1 scaled to 0-100) |
| 3 | Naturalness | 15% | Auto | Turn-taking quality (overlap and gap penalties) |
| 4 | Task Success | 30% | LLM | Goal completion (0-10 rated, highest weight) |
| 5 | Error Recovery | 10% | LLM | Handling misunderstandings and confusion |
| 6 | Language Quality | 10% | LLM | Turkish language fluency and grammar |
| 7 | Empathy/Tone | 10% | LLM | Emotional appropriateness and warmth |

### Automatic Score Formulas

**Speed:** `max(0, 100 - avgResponseMs / 20)`
- 0ms response = 100, 500ms = 75, 1000ms = 50, 2000ms+ = 0

**Understanding:** `min(100, avgTranscriptConfidence * 100)`
- Direct mapping from Freya STT confidence (0-1)

**Naturalness:** `max(0, 100 - overlapPenalty - gapPenalty)`
- `overlapPenalty = totalOverlapMs / 100`
- `gapPenalty = |avgGapMs - 500| / 100` (500ms is the ideal conversational gap)

### LLM Judge

Four Turkish-language prompts evaluate conversation quality on a 0-10 scale. Scores are multiplied by 10 to normalize to 0-100 before weighting. All four dimensions are evaluated in parallel using the configured judge model.

### Grading Scale

| Score | Grade | Meaning |
|-------|-------|---------|
| 90-100 | A+ | Exceptional - production ready |
| 80-89 | A | Excellent - minor improvements needed |
| 70-79 | B | Good - needs some work |
| 60-69 | C | Acceptable - noticeable issues |
| 50-59 | D | Below average - significant problems |
| 0-49 | F | Failing - major issues |

---

## Telemetry

### Data Model

Telemetry is stored in the `voice_telemetry` table with three JSON columns:

| Column | Type | Description |
|--------|------|-------------|
| `turn_telemetry` | `TurnTelemetry[]` | Per-turn timing, content, and coordination data |
| `session_telemetry` | `SessionTelemetry` | Aggregated session summary (calculated at end) |
| `voila_score` | `VoilaScoreResult` | Composite score with breakdown (calculated after evaluation) |

### Per-Turn Telemetry Fields

Each turn captures the full pipeline timing chain:

```
VAD Start → VAD End → STT Start → STT End → LLM Start → LLM First Token → LLM End → TTS Start → TTS First Chunk → TTS End → Playback Start → Playback End
```

Plus content (transcript, response text, confidence) and turn coordination (overlap, gap, interruption).

### Session Summary Fields

Aggregated from turn data:
- **Latency distribution:** avg, p50, p95, max, min response times
- **Component latencies:** avg STT, LLM, LLM TTFT, TTS
- **Turn statistics:** total, caller, agent turn counts
- **Conversation quality:** overlap total/count, interruptions, avg gap
- **Duration:** total, speech, silence time

---

## API

### POST /api/realtime/telemetry

Append turn data or set session summary. Uses find-or-create pattern per session.

```bash
# Append a turn
curl -X POST http://localhost:3000/api/realtime/telemetry \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "uuid",
    "turnTelemetry": {
      "turnIndex": 0,
      "speaker": "caller",
      "vadStartMs": 0,
      "vadEndMs": 1500,
      "totalResponseMs": 450,
      "transcript": "Merhaba, yardim edebilir misiniz?",
      "transcriptConfidence": 0.92,
      ...
    }
  }'

# Set session summary (typically at session end)
curl -X POST http://localhost:3000/api/realtime/telemetry \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "uuid",
    "sessionTelemetry": {
      "avgResponseMs": 450,
      "p50ResponseMs": 400,
      "p95ResponseMs": 800,
      ...
    }
  }'
```

**Response:** `{ "success": true, "id": "uuid" }`

### GET /api/realtime/telemetry?sessionId=xxx

Returns full telemetry record (turns + session summary + voila score) or 404.

---

## Pipeline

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

## UI Components

| Component | File | Description |
|-----------|------|-------------|
| VoilaScoreBadge | `src/components/score/voila-score-badge.tsx` | Score number + colored grade badge |
| DimensionBars | `src/components/score/dimension-bars.tsx` | 7 horizontal progress bars with weights |
| LatencyCard | `src/components/telemetry/latency-card.tsx` | 4-stat grid (avg, p50, p95, max) |
| TimelineVisualization | `src/components/telemetry/timeline-visualization.tsx` | Horizontal bar with caller/agent segments |

These components render on the conversation detail page when the conversation source is `livekit` and telemetry data exists.

---

## Key Files

| File | Purpose |
|------|---------|
| `src/db/schema/voice-telemetry.ts` | Table schema + `TurnTelemetry` / `SessionTelemetry` interfaces |
| `src/app/api/realtime/telemetry/route.ts` | POST (append turns) + GET (fetch) API |
| `src/lib/evaluation/voila-score.ts` | Score calculator + session summary aggregation |
| `src/lib/evaluation/llm-judge-prompts.ts` | 4 Turkish LLM judge prompts + `runVoilaJudge()` |
| `src/lib/realtime-voice/processor.ts` | Orchestrates score calculation after session ends |

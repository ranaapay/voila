# Voila

AI agent testing platform. Simulate multi-turn conversations against defined scenarios, upload real call recordings, and score agent performance using LLM-as-judge evaluation.

## How It Works

**Simulated conversations:** Define an agent (system prompt + model) and scenarios (persona, goal, success criteria). Voila generates multi-turn dialogs and evaluates them automatically.

**Uploaded audio:** Upload a real call recording. Voila transcribes it via Deepgram, extracts audio features (latency, speech rate, overlaps), and evaluates both content quality and voice quality.

```
Agent + Scenarios → Simulated Conversations ─┐
                                              ├→ LLM-as-Judge Evaluation → Scores & Insights
Audio Upload → Deepgram Transcription ────────┘
```

## Feature Status

| Feature | Status | Details |
|---|---|---|
| Voice agent evaluation | Partial | Speech rate, response latency, turn-taking quality, overlap detection. Missing: speech recognition quality, accent handling, interruption management. |
| Multi-turn conversation testing | Yes | Simulation engine with realistic conversation state, persona-driven callers, goal-based stopping. |
| AI agent "Loop" (dataset generation, scorer suggestions, production analysis) | No | Not implemented. |
| Experiment management with side-by-side comparison | Yes | Side-by-side config diffs (model, temperature, system prompt), score deltas with color-coded indicators, per-scenario breakdown with metric drill-down, pass rate and cost comparison. |
| LLM-as-judge with custom and pre-built scorers | Yes | 8 pre-built metrics (4 content + 4 voice), custom metrics with rubrics, parallel evaluation. |
| Analytics dashboard | Yes | Score trends, score distribution histogram, pass rate over time, per-metric averages, agent comparison charts. Date range filtering (7d/30d/90d/all). |
| Regression detection | Yes | Welch's t-test for statistical significance (p-value, confidence level). Falls back to threshold-based detection when insufficient data. Visual warnings on experiment pages. |
| Conversation search & filtering | Yes | Server-side filtering by source, pass/fail, score range, and text search. URL-param-driven with pagination. |
| Adversarial / red team testing | Yes | 15 pre-built hostile personas across 8 categories. REST API + server actions for scenario generation. See `ADVERSARIAL_TESTING.md`. |
| AI scenario generation | Yes | LLM-powered automatic generation of diverse test scenarios (success paths, edge cases, error handling, adversarial). Quality validation, diversity checking, cost tracking. See `AI_SCENARIO_GENERATION.md`. |
| Comprehensive logging and tracing | No | Transcripts and scores stored, but no structured tracing or observability layer. |
| Prompt playground and versioning | Partial | System prompt snapshotted at run time for experiment comparisons. No playground or deployment workflow. |

## Getting Started

### Prerequisites

- Node.js 18+
- At least one LLM API key (Google, Groq, or OpenAI)

### Setup

```bash
npm install

# Configure environment
cp .env.example .env.local
# Edit .env.local and add your API keys

# Initialize database and seed default metrics
npm run db:push
npm run db:seed

# Start dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

| Variable | Required | Purpose |
|---|---|---|
| `GOOGLE_API_KEY` | Yes (or another LLM key) | Gemini models (default agent model) |
| `GROQ_API_KEY` | Recommended | Llama/Gemma models (caller simulation + judge) |
| `OPENAI_API_KEY` | Optional | GPT-4o models |
| `DEEPGRAM_API_KEY` | For audio features | Audio transcription + diarization |
| `INGEST_API_KEY` | No | API key for `/api/ingest` endpoint auth (open if unset) |
| `DATABASE_URL` | No | SQLite path (defaults to `file:./sqlite.db`) |

## Default Metrics

Seeded via `npm run db:seed`:

**Content metrics:**

| Metric | What it measures |
|---|---|
| Task Completion | Did the agent achieve the caller's goal? |
| Instruction Following | Did the agent follow its system prompt? |
| Conversation Naturalness | Was the conversation human-like? |
| Hallucination Detection | Did the agent make things up? |

**Voice metrics** (evaluated only for uploaded audio):

| Metric | What it measures |
|---|---|
| Response Latency | Agent response timing and delays |
| Speech Naturalness | Human-like prosody and pacing |
| Turn-Taking Quality | Clean transitions, no interruptions |
| Voice Consistency | Stable tone throughout conversation |

Custom metrics can be added with any rubric and score range.

## Project Structure

```
src/
├── app/
│   ├── (dashboard)/          # Pages: agents, scenarios, runs, metrics, experiments, conversations
│   └── api/
│       ├── runs/[runId]/     # Execute and progress-poll endpoints
│       └── audio/            # Upload, process, speakers, status endpoints
├── components/
│   ├── ui/                   # Radix-based primitives (shadcn/ui)
│   ├── audio/                # Upload, speaker mapping, processing status, audio features
│   ├── conversations/        # Transcript viewer, score panel
│   └── layout/               # Sidebar, header
├── db/
│   ├── schema/               # Drizzle table definitions & relations
│   └── seed.ts               # Default metrics seeder (8 metrics)
└── lib/
    ├── simulation/           # Multi-turn conversation engine + cost tracking + retry logic
    ├── evaluation/           # LLM-as-judge engine, content + voice judge prompts
    ├── adversarial/          # Adversarial persona library + scenario generator (Phase 3, Feature #11)
    ├── scenario-generation/  # AI-powered scenario generation (Phase 3, Feature #10)
    ├── audio/                # Deepgram client, feature extraction, speaker mapping
    ├── auth/                 # API key validation for ingest endpoints
    ├── statistics/           # Welch's t-test for regression significance
    └── llm/                  # Multi-provider client (Google, Groq, OpenAI) + model definitions
```

## Tech Stack

- **Framework:** Next.js 16 (App Router, Server Components, Server Actions)
- **Database:** SQLite via LibSQL + Drizzle ORM
- **LLM Providers:** Google Gemini, Groq, OpenAI (via Vercel AI SDK)
- **Audio:** Deepgram Nova 2 (transcription + diarization)
- **UI:** Tailwind CSS v4, Radix UI (shadcn/ui), React Hook Form + Zod

## Scripts

```bash
npm run dev           # Start development server
npm run build         # Production build
npm run lint          # ESLint
npm run db:push       # Apply schema changes to database
npm run db:generate   # Generate migration files
npm run db:seed       # Seed default metrics
npm run db:studio     # Open Drizzle Studio (DB browser)
```

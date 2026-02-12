# CLAUDE.md

## What is Voila?

AI agent testing platform with three modes: **simulated conversations** (auto-generated text dialogs), **realtime voice** (live conversations via LiveKit), and **uploaded audio** (call recordings via Deepgram). All evaluated using LLM-as-judge scoring.

**Language:** Realtime voice conversations are in **Turkish**.

## Commands

```bash
npm run dev          # Dev server at http://localhost:3000
npm run build        # Production build (verify types/build)
npm run lint         # ESLint check
npm run db:push      # Apply schema changes
npm run db:seed      # Seed default metrics
npm run db:studio    # Open Drizzle Studio
```

## Tech Stack

- **Framework:** Next.js 16 with App Router
- **Database:** SQLite via Drizzle ORM
- **UI:** Radix UI + shadcn/ui + Tailwind CSS v4
- **Forms:** React Hook Form + Zod
- **LLM:** All calls via fal.ai OpenRouter (`https://fal.run/openrouter/router`)

## Project Structure

```
src/
├── app/(dashboard)/     # Pages + Server Actions (actions.ts)
├── app/api/             # API routes (long-running jobs, polling)
├── components/ui/       # shadcn/ui components
├── db/schema/           # Drizzle schema
├── lib/
│   ├── llm/             # Multi-provider LLM client
│   ├── simulation/      # Conversation simulation engine
│   ├── evaluation/      # LLM-as-judge engine
│   ├── realtime-voice/  # LiveKit session management
│   └── audio/           # Deepgram transcription
└── types/               # Zod schemas
agents/
├── caller_agent/        # Python caller (requires Python 3.11)
└── support_agent/       # Python support agent
```

## Key Patterns

- **CRUD:** Server Actions in `actions.ts` files
- **Background jobs:** API routes with fire-and-forget pattern
- **Path alias:** `@/*` maps to `./src/*`
- **Styling:** `cn()` utility for class merging

## Environment

Requires at least one LLM API key. See `docs/ARCHITECTURE.md` for full variable list.

```bash
FAL_AI_API_KEY=...             # Required - all LLM calls go through fal.ai OpenRouter
DATABASE_URL=file:./sqlite.db  # default
```

## Deployment

- **NextJS app:** `fly deploy -a voila-nextjs`
- **Caller agent:** `fly deploy -a voila-caller --config agents/caller_agent/fly.toml --dockerfile agents/caller_agent/Dockerfile`
- **Support agent:** `fly deploy -a voila-support --config agents/support_agent/fly.toml --dockerfile agents/support_agent/Dockerfile`
- **Production DB** is at `/data/sqlite.db` on Fly.io. When making local DB changes (schema migrations, data fixes), always apply them to production too via `fly ssh console -a voila-nextjs`.

## Deep Dive

For detailed pipeline docs, API routes, and data model: `docs/ARCHITECTURE.md`

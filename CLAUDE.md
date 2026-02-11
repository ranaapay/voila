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
- **LLM:** Multi-provider (Gemini, Groq, OpenAI)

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
GOOGLE_API_KEY=...   # or GROQ_API_KEY or OPENAI_API_KEY
DATABASE_URL=file:./sqlite.db  # default
```

## Deep Dive

For detailed pipeline docs, API routes, and data model: `docs/ARCHITECTURE.md`

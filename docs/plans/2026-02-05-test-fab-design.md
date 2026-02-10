# Test FAB Design

A floating action button for testers to quickly populate and manage test data.

## Visibility

Controlled by `NEXT_PUBLIC_SHOW_TEST_FAB=true` env var. Server-side API routes also check this flag.

## Component: `<TestFAB />`

- Fixed position, bottom-right (`bottom-6 right-6 z-50`)
- Injected in dashboard layout (`src/app/(dashboard)/layout.tsx`)
- Click toggles an expanding menu (bottom-to-top list)
- Click outside or Escape closes the menu

### Menu Items

| Order | Label | Icon | Action |
|-------|-------|------|--------|
| 1 | Auto-fill form | `Wand2` | Detect current route, fill form via DOM manipulation |
| 2 | Seed sample data | `Database` | Create agent + 3 scenarios via API |
| 3 | Seed full pipeline | `Rocket` | Create agent + scenarios + test run, trigger execution, redirect to run page |
| 4 | Reset all data | `Trash2` | Confirmation dialog, then delete all data in dependency order |

## Auto-fill Data

### Agent form (`/agents/new`, `/agents/[id]`)

- name: "Pizza Order Assistant"
- description: "A voice agent that handles pizza orders over the phone"
- systemPrompt: Realistic 3-4 sentence prompt about handling pizza orders
- model: "gpt-4o-mini"
- temperature: 0.7

### Scenario form (`/scenarios/new`, `/scenarios/[id]`)

- name: "Simple pepperoni pizza order"
- description: "Customer calls to order a single pepperoni pizza for delivery"
- personaDescription: "A straightforward customer who knows exactly what they want"
- goal: "Successfully place an order for a large pepperoni pizza with delivery to 123 Main St"
- successCriteria: "Agent confirms order details, delivery address, and provides estimated time"
- initialMessage: "Hi, I'd like to order a pizza please"
- maxTurns: 15
- tags: "pizza, simple, delivery"

### Test Run form (`/runs/new`)

- Selects first available agent and all scenarios
- name: "Test Run - {date}"

### Injection method

DOM manipulation: `querySelector` by input name, set value via native setter, dispatch `input` and `change` events. No changes to existing form components.

## API Routes

### `POST /api/test/seed`

Creates sample data:
- 1 agent (pizza order assistant)
- 3 scenarios (simple order, complex order with modifications, complaint handling)
- Returns created IDs

### `POST /api/test/seed-pipeline`

Same as seed, plus:
- Creates a test run linking agent to all scenarios
- Triggers execution via `POST /api/runs/[runId]/execute`
- Returns run ID for redirect

### `POST /api/test/reset`

Deletes all data in dependency order:
1. evaluation_scores
2. evaluations
3. conversations
4. test_run_scenarios
5. test_runs
6. scenarios
7. agents

All routes check `NEXT_PUBLIC_SHOW_TEST_FAB === 'true'` server-side and return 403 otherwise.

## Files to Create/Modify

| File | Action |
|------|--------|
| `src/components/test-fab/test-fab.tsx` | New — FAB component |
| `src/components/test-fab/auto-fill.ts` | New — route detection + form filling logic |
| `src/components/test-fab/sample-data.ts` | New — sample data definitions |
| `src/app/api/test/seed/route.ts` | New — seed API |
| `src/app/api/test/seed-pipeline/route.ts` | New — seed + run API |
| `src/app/api/test/reset/route.ts` | New — reset API |
| `src/app/(dashboard)/layout.tsx` | Modify — add `<TestFAB />` |
| `.env.example` | Modify — add `NEXT_PUBLIC_SHOW_TEST_FAB` |

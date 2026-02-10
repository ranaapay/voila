# Voila Roadmap

**Target:** Solo developers + engineering teams building voice AI agents
**Model:** Primarily SaaS
**Strategic direction:** Production observability + intelligent testing

---

## Current State

### Core Strengths
| Feature | Status |
|---|---|
| Multi-turn conversation simulation | Solid |
| LLM-as-judge evaluation (8 default + custom metrics) | Solid |
| Audio upload + Deepgram transcription + voice eval | Solid |
| Experiment management with baseline comparison UI | Solid |
| Multi-provider LLM support (Google, Groq, OpenAI) | Good |
| Cost tracking (per-model token pricing) | Good |
| Analytics dashboard (trends, distributions, agent comparison) | Done |
| Regression detection (experiment + run level) | Done |
| Conversation search & filtering | Done |

### Competitive Positioning
No other tool (open-source or commercial) combines all three:
1. **Simulation** (generate conversations from scenarios)
2. **Real audio evaluation** (upload + transcribe + evaluate recordings)
3. **LLM-as-judge** with content + voice metrics

---

## Phase 1: Foundation Polish - DONE

| # | Feature | Status | Details |
|---|---|---|---|
| 1 | Update README feature status | Done | Corrected experiment comparison description |
| 2 | Analytics dashboard | Done | Score trends, distributions, pass rates, metric averages, agent comparison |
| 3 | Regression detection | Done | Auto-flags score drops >1.0 on experiment comparison and run detail pages |
| 4 | Conversation search & filtering | Done | Filter by pass/fail, score range, scenario on run detail and conversations pages |

## Phase 2: Production Observability

**Goal:** Make Voila the place teams go to understand how their voice agents perform in production. This is the SaaS stickiness play — once production data flows through Voila, switching cost is high.

| # | Feature | Status | Details |
|---|---|---|---|
| 5 | Production conversation import API | Done | REST API (`POST /api/ingest`) to push production call transcripts into Voila for automatic LLM-as-judge evaluation. Supports deduplication via externalId, optional tags, and source filtering in the UI. |
| 6 | Structured logging & tracing | Not started | Request IDs, LLM call traces (model, tokens, latency per call), evaluation traces. Queryable in the UI. |
| 7 | Quality dashboard | Not started | Time-series charts of agent quality scores across production conversations. Spot trends and degradation. |
| 8 | Alerting | Not started | Threshold-based alerts (email/webhook) when scores drop below configured levels or error rates spike. |
| 9 | Shadow mode evaluation | Not started | Evaluate production conversations against new metrics/prompts without affecting users. Test changes safely against real data. |

## Phase 3: Intelligent Testing (Parallel with Phase 2)

**Goal:** Use AI to generate better tests automatically. This is the "wow factor" that differentiates from manual test-writing tools.

| # | Feature | Status | Details |
|---|---|---|---|
| 10 | AI scenario generation | Done | LLM-powered scenario generation using `llama-3.3-70b-versatile`. Automatically creates diverse test scenarios (success paths, edge cases, error handling, adversarial) based on agent context. Includes quality validation, diversity checking, and cost tracking (~$0.54¢/scenario in batches). REST API + server actions. See `AI_SCENARIO_GENERATION.md` for details. |
| 11 | Adversarial / red team testing | Done | Built-in adversarial persona library (15 personas across 8 categories): prompt injection, social engineering, emotional manipulation, topic derailment, edge cases, confusion loops, politeness attacks. REST API + server actions for scenario generation. See `ADVERSARIAL_TESTING.md` for details. |
| 12 | Diverse persona attributes | Not started | Persona modifiers: emotional state, communication style, behavioral patterns (interrupts, silence, topic changes). |
| 13 | Chaos engineering | Not started | Inject failures at specific conversation turns: LLM timeouts, malformed tool responses, rate limits. Test agent resilience. |

## Phase 4: Developer Workflow (After Phases 2-3)

**Goal:** Make Voila part of the CI/CD pipeline. This matters more once there's production data flowing + intelligent tests.

| # | Feature | Status | Details |
|---|---|---|---|
| 14 | CI/CD API | Not started | REST endpoints to create agents, scenarios, trigger runs, poll results, get pass/fail. Enables `voila test` in CI. |
| 15 | Webhook notifications | Not started | Notify Slack/email/CI on run completion, regression, or threshold breach. |
| 16 | Prompt playground | Not started | Interactive prompt editor with instant single-scenario test. Quick iteration without full test suite. |
| 17 | Prompt versioning | Not started | Version history for agent system prompts. Diff between versions. Link runs to prompt versions. |

## Phase 5: Scale & Enterprise (Future)

**Goal:** Enterprise-grade features for larger teams.

| # | Feature | Status | Details |
|---|---|---|---|
| 18 | SDK/CLI | Not started | Node.js/Python SDK + CLI for programmatic access |
| 19 | Stress/load testing | Not started | Concurrent simulation runs under load |
| 20 | Multi-tenancy & auth | Not started | Team/org support, RBAC. Required for SaaS. |
| 21 | Compliance reporting | Not started | HIPAA, SOC 2 evaluation templates |
| 22 | Human-in-the-loop labeling | Not started | Manual annotation UI for ambiguous evaluations |

---

## Feature Gap vs. Competitors

| Capability | Who Has It | Voila Status |
|---|---|---|
| Structured logging & tracing | Braintrust, Roark | Phase 2 |
| Production conversation import | Roark, Hamming, Bluejay | Phase 2 |
| Alerting (threshold-based) | Roark, Hamming | Phase 2 |
| Shadow mode (eval live traffic) | Hamming | Phase 2 |
| AI-powered scenario generation | Coval, Cekura | Done (Phase 3) |
| Adversarial / red team testing | Bluejay, Hamming, agent-chaos | Done (Phase 3) |
| Diverse personas (accents, emotions, noise) | Bluejay, Cekura, Coval | Phase 3 |
| Chaos engineering (failure injection) | agent-chaos | Phase 3 |
| CI/CD integration (API/webhook) | Coval, Roark, Hamming | Phase 4 |
| Prompt playground & versioning | Braintrust, Hamming | Phase 4 |
| SDK/CLI | Roark, Braintrust | Phase 5 |
| Compliance/audit reporting | Hamming, Roark | Phase 5 |

## Key Risks

1. **Roark and Hamming are well-funded** and moving fast on observability. Speed matters.
2. **Braintrust is general-purpose** and could absorb voice-specific features ($41M funded).
3. **SaaS requires multi-tenancy and auth** — currently not built. Foundational for the business model.

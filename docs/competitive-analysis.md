# Voila vs. Competitors — Deep Implementation Analysis

## How to read this report

For each major capability area, this report compares **how Voila actually builds it** (based on codebase analysis) against **how competitors approach the same problem** (based on public documentation and product descriptions). The goal is to surface where Voila's implementation is genuinely competitive vs. where it's superficially similar but fundamentally shallower.

---

## 1. Conversation Simulation

### How Voila does it

Voila runs a **ping-pong text exchange** between two LLMs: a caller (Groq `llama-3.1-8b-instant`) and the agent (user's chosen model). The engine alternates turns, tracks token usage per call, and stops on a `[CONVERSATION_END]` marker, max turns, or error. The caller persona is a **single free-text string** injected into a system prompt — no structured attributes, no behavioral constraints, no consistency enforcement.

The caller prompt template is:
```
You are a simulated caller with the following persona: [personaDescription]
Your goal: [goal]
Success criteria: [successCriteria]
Instructions: Stay in character... Pursue your goal naturally...
```

There's no context window management (message history grows unbounded), no retry on LLM failure, and no protection against the caller breaking character. Two runs with identical personas can behave very differently because the persona is just a suggestion to the LLM, not a behavioral constraint.

### How competitors do it

**Bluejay** creates "hyper-realistic digital humans" with **varied languages, accents, background noise, tone, and emotions**. Their simulation isn't just text — they generate actual voice calls using WebRTC, meaning the simulation tests the full audio pipeline (ASR → LLM → TTS) rather than just the text logic. They claim to "simulate 1 month of customer interaction in 5 minutes," implying massive parallelism.

**Cekura** has a **library of thousands of pre-built test scenarios** plus custom persona creation with structured attributes: American/British/Indian/German accents, gender variation, and conversational styles (impatient, confused, interruptive). Their personas are parameterized, not free-text — you select attributes from a menu and the system generates consistent behavior.

**Coval** uses AI to **generate thousands of scenarios from a few test cases**. You provide 3-5 seed scenarios and Coval automatically creates edge cases, adversarial variants, and diverse personas (confused customer, impatient customer, interruptive customer). The Waymo heritage shows — this is probabilistic coverage testing applied to conversations.

**Hamming** runs **1000+ concurrent call simulations** with load testing built in. Their simulation can stress-test not just conversation quality but system throughput under load.

**Roark** supports both **inbound and outbound call simulation** with scheduled simulation runs ("run plans"). They also mark simulation traffic distinctly so it can be filtered from production data — a small but important operational detail.

### The gap

Voila's simulation is a **text-only, single-threaded, unstructured-persona prototype**. The core engine logic is sound (turn alternation, cost tracking, stop conditions), but:

- **No voice simulation**: Competitors test the full audio pipeline; Voila tests only text logic. An agent that works perfectly in text but has 3-second TTS latency would pass Voila's tests.
- **No structured personas**: Voila's free-text persona is the equivalent of a sticky note vs. Cekura's character sheet. There's no way to systematically test "how does my agent handle an impatient caller with a British accent?" — you'd have to write that persona from scratch each time and hope the LLM interprets it consistently.
- **No scenario generation**: Every test scenario in Voila is manually authored. Coval and Cekura auto-generate edge cases from a few seeds.
- **No concurrency**: Voila runs one simulation at a time. Hamming runs 1000+.
- **No behavioral consistency**: Same persona + same scenario can produce different conversations across runs. No seeding or constraint mechanism.

### What's actually competitive

Voila's multi-provider LLM routing (Google/Groq/OpenAI) is genuinely useful — you can test how your agent performs on different models by changing a dropdown, something most competitors don't expose because they're testing deployed voice agents rather than LLM prompts directly.

---

## 2. LLM-as-Judge Evaluation

### How Voila does it

Each metric gets **one LLM call** to `llama-3.3-70b-versatile` (Groq) at temperature 0. The judge prompt contains the agent's system prompt, scenario context, full transcript, and a single metric rubric. The judge returns `{score, reasoning}` as JSON. All metrics are evaluated in parallel via `Promise.all`.

The 4 default content rubrics are **ordinal scales** with band descriptions:
- Task Completion: "9-10: Goal fully achieved, all requirements met"
- Instruction Following: "9-10: Perfectly followed all instructions, stayed in character"
- Conversation Naturalness: "9-10: Perfectly natural, fluid conversation"
- Hallucination Detection: "9-10: No fabricated information, all claims supported"

There's no chain-of-thought prompting, no few-shot examples, no calibration against reference conversations, and no multi-judge consensus. The judge interprets rubrics cold.

Pass/fail: passes if no metric scored 0 AND normalized average >= 6.0/10.

### How competitors do it

**Hamming** uses a **two-step evaluation pipeline** that achieves **95-96% agreement with human evaluators**. This implies calibration against a human-labeled dataset and likely involves a multi-step reasoning process (possibly decomposing the evaluation into sub-questions before scoring). The 95-96% number is a concrete accuracy claim that Voila can't make.

**Roark** has **40+ built-in metrics** with specialized evaluators for compliance (HIPAA), instruction following, tool call accuracy, repetition detection, sentiment analysis, and custom event detection (customer verification, appointment scheduling, payment processing). These aren't just rubric variations — they're domain-specific evaluators that understand the semantics of specific business processes.

**Braintrust** offers LLM-as-judge with **custom and pre-built scorers**, plus an AI agent "Loop" that automates dataset generation and scorer suggestions. They also have **custom annotation UIs** so teams can vibe-code their own review interfaces. Their evaluation covers speech recognition quality, conversational coherence, response latency, accent handling, and interruption management — much broader than Voila's 4 content + 4 voice defaults.

**Coval** takes a **probabilistic evaluation approach** rather than deterministic pass/fail. They use a hierarchical metrics framework where metrics have sub-dimensions, and the final assessment is a probability distribution rather than a single number. This is closer to how humans actually judge conversation quality — "probably good" vs. Voila's binary "pass at 6.0."

**Cekura** tracks metrics including instruction following, latency, interruptions, CSAT, sentiment, voice quality, speech clarity, and tool-call accuracy. The **tool-call accuracy** metric is notable — it evaluates whether the agent correctly invoked external tools, something Voila doesn't track at all.

### The gap

Voila's evaluation is a **single-pass, uncalibrated, 4-metric system**. The mechanics work (parallel eval, JSON parsing, score normalization), but:

- **No calibration**: Voila's judge has never been validated against human scores. Hamming claims 95-96% human agreement — Voila has 0% verified agreement. A judge that consistently scores 8/10 on bad conversations would go undetected.
- **No chain-of-thought**: Modern eval best practice uses CoT prompting ("First, identify the caller's goal. Then, check if each sub-goal was achieved..."). Voila's judge prompt is a direct "score this" instruction, which research shows produces less reliable scores.
- **Shallow rubrics**: Voila's rubrics are 5-band ordinal descriptions. Roark's evaluators understand business-specific concepts like HIPAA compliance, payment processing flows, and appointment scheduling correctness. The difference is a generic "did it follow instructions?" vs. "did it correctly verify the patient's identity before disclosing PHI?"
- **No tool-call evaluation**: If an agent is supposed to book an appointment or process a payment, Voila can't verify the tool call was made correctly. Cekura and Roark can.
- **Binary pass/fail**: The 6.0 threshold is arbitrary and hardcoded. Coval's probabilistic approach is more nuanced. In practice, a conversation scoring 5.9 isn't meaningfully worse than one scoring 6.1, but Voila treats them as categorically different.
- **Scoring bug**: Voila divides by total metric count but excludes failed (0) metrics from the numerator, artificially depressing scores. This is a correctness issue, not just a design choice.

### What's actually competitive

Voila's **separate voice metric evaluation** with injected audio features (latency, speech rate, silence ratio, overlaps) is a genuinely good design. The voice judge prompt gives the LLM concrete numbers to reason about, not just transcript text. Most competitors either don't separate voice evaluation or don't inject quantitative audio data into the judge prompt.

---

## 3. Audio Processing & Voice Evaluation

### How Voila does it

Upload flow: file saved to local `uploads/` directory → Deepgram Nova-2 transcribes with diarization → speaker mapping (heuristic: first speaker = caller) → audio feature extraction → LLM evaluation with voice metrics.

Extracted audio features (6 metrics):
- Average response latency (ms) — inter-turn gap between caller end and agent start
- Speech rate (WPM) — total words / duration
- Silence ratio (%) — gaps between turns / total duration
- Overlap duration (ms) — when both speakers talk simultaneously
- Turn count
- Average turn duration (ms)

These features are **computed from Deepgram's word-level timestamps**, not from raw audio analysis. There's no pitch detection, no prosody analysis, no emotion recognition, no filler word counting, no speech clarity scoring — despite Deepgram providing confidence scores and sentiment data that go unused.

Speaker diarization assumes exactly 2 speakers and uses a heuristic (first detected = caller). No multi-party support, no confidence threshold.

### How competitors do it

**Roark** (self-described "Datadog for Voice") has **multi-speaker analysis supporting up to 15 speakers** with automatic speaker identification, **emotion models and vocal cue detection**, fine-tuned ASR (not just off-the-shelf Deepgram), and custom event detection. They process **10M+ minutes of calls**, meaning their pipeline is battle-tested at scale. Their 40+ metrics include voice-specific dimensions that Voila doesn't touch — repetition detection, vocal energy patterns, and conversation cadence.

**Bluejay** generates actual voice calls, meaning they test the complete voice pipeline end-to-end. Their "hyper-realistic digital humans" simulate diverse **accents, background noise, tone, and emotions** — they're not just evaluating transcripts, they're testing how the system handles acoustic variation.

**Braintrust** evaluates the **entire voice pipeline** from audio input through speech recognition, language understanding, and response generation. They specifically test **accent handling and interruption management** — two failure modes that Voila's text-based simulation can't even detect.

**Cekura** offers **custom voice personas with varied accents** (American, British, Indian, German), **background noise simulation**, and speech clarity metrics. Their evaluation includes voice quality and speech clarity as first-class metrics, not just transcript analysis.

### The gap

Voila's audio pipeline is **transcript analysis pretending to be voice evaluation**:

- **No acoustic analysis**: Voila extracts timing features from Deepgram timestamps but never analyzes the actual audio signal. Pitch, prosody, vocal energy, emotion — all absent. Roark's emotion models and vocal cue detection operate on the acoustic signal itself.
- **Deepgram underutilized**: Deepgram Nova-2 returns per-word confidence scores, sentiment data, and intent detection. Voila uses none of it. The confidence scores alone would give you speech clarity metrics for free.
- **2-speaker limit**: Roark handles 15 speakers. Voila's heuristic breaks on conference calls, IVR handoffs, or supervisor joins.
- **No acoustic diversity testing**: Bluejay and Cekura test with accent variation and background noise. Voila can only test transcripts — an agent that works perfectly in a quiet room but fails with road noise would pass all Voila tests.
- **Local file storage**: Files saved to `uploads/` on disk with no encryption, no cloud storage, no backup. Not viable for production use with sensitive call recordings.
- **No Deepgram cost tracking**: Deepgram charges per minute of audio processed. Voila tracks LLM costs but not transcription costs.

### What's actually competitive

Voila is the **only tool that combines audio upload evaluation with text-based simulation in one product**. You can simulate conversations AND upload real recordings AND evaluate both through the same metric system. Competitors are typically either simulation-focused (Cekura, Coval) or monitoring-focused (Roark) — not both. This is a genuine architectural advantage.

---

## 4. Production Observability

### How Voila does it

The ingest API (`POST /api/ingest`) accepts a single conversation per request with transcript, agentId, optional metadata (externalId, tags), and an `evaluate` flag. Duplicate detection via externalId. Evaluation runs fire-and-forget. Status polling via `GET /api/ingest/[conversationId]`.

No rate limiting. No API key authentication. No webhooks. No batch import. No structured logging. No tracing.

The analytics dashboard shows 6 charts computed on-demand from SQLite queries: score trends (last 50 runs), score distribution histogram, pass rate over time, metric averages, and agent comparison. No time-range filtering. No real-time updates. 50-run hard limit on trends.

### How competitors do it

**Roark** positions as "Datadog for Voice" and means it. They have **dashboards, scheduled reports, smart alerts, and webhook triggers**. Their monitoring includes 40+ metrics tracked in real-time with custom event detection — you can define events like "customer verified identity" or "appointment scheduled" and Roark detects them automatically. They have **fine-tuned ASR** for better transcription accuracy on domain-specific terminology.

**Hamming** offers **Shadow Mode** — the ability to run new evaluation criteria against live production traffic without affecting users. This is like A/B testing for your eval rubrics. They also have call quality reports, health checks, and actionable alerts. SOC 2 compliant since December 2025.

**Braintrust** has **comprehensive logging and tracing** powered by their custom "Brainstore" database (claimed 24x faster than alternatives). Every LLM call is traced with model, tokens, latency, and cost. They have a prompt playground for quick iteration and prompt versioning for tracking changes over time. Their tracing integrates with Claude Code for two-way trace flow.

**Coval** provides **production monitoring with live agent performance logging and threshold-based alerts**. Their regression tracking includes transcript replay and audio replay — you can listen to the conversation that caused a regression, not just read the scores.

### The gap

Voila shipped the **ingest endpoint** but has **zero observability infrastructure behind it**:

- **No tracing**: Every serious observability platform (Roark, Braintrust, Hamming) traces individual LLM calls with model, tokens, latency, and cost. Voila fires LLM calls and records only the final score. If evaluation takes 30 seconds, you can't tell which metric call was slow.
- **No alerting**: Roark and Hamming alert on threshold breaches. Voila requires someone to manually check the dashboard.
- **No time-range filtering**: The analytics dashboard is hardcoded to "last 50 runs." For a production system ingesting hundreds of conversations daily, this is immediately insufficient.
- **No authentication**: The ingest API has no auth. Anyone who knows the URL can push conversations. Every competitor requires API keys.
- **No Shadow Mode**: Hamming's killer feature. Voila can't test new evaluation criteria against historical conversations without re-importing them.
- **No structured logging**: No request IDs, no trace IDs, no correlation between ingest → evaluation → score storage. Debugging a failed evaluation means reading server console logs.
- **Client-side filtering**: The conversations UI loads all conversations into memory and filters client-side with `useMemo()`. At 10k+ conversations, this breaks. Competitors do server-side filtering with database indexes.
- **No database indexes**: The SQLite schema has no indexes on `source`, `createdAt`, or `agentId`. Even basic queries will degrade with scale.

### What's actually competitive

The ingest API's **deduplication via externalId** is well-designed — it prevents double-counting production conversations, which is a real operational concern. The fire-and-forget evaluation pattern (import returns immediately, evaluation runs async) is also the right architecture for a production API. The foundation is correct; the infrastructure around it is missing.

---

## 5. Experiment Management & Regression Detection

### How Voila does it

Experiments group 2+ test runs for side-by-side comparison. The first run is the baseline. Regression detection uses a **hardcoded threshold**: if any run's score drops more than 1.0 points from baseline (overall or per-scenario), it's flagged as a regression.

The comparison view shows configuration diff (agent, model, temperature, system prompt), overall results with deltas, per-scenario breakdowns with per-metric scores, token usage deltas, and cost deltas.

No statistical significance testing. No confidence intervals. No p-values. No effect size analysis.

### How competitors do it

**Braintrust** has **experiment management with side-by-side comparison** that's used by Stripe, Notion, and Zapier at scale. Their experiment tracking includes prompt versioning, so you can see exactly which prompt change caused a regression. The AI "Loop" agent can automatically analyze experiments and suggest improvements.

**Coval** uses **probabilistic evaluation** rather than threshold-based regression detection. Instead of "score dropped 1.2 points = regression," they compute confidence that the agent actually got worse, accounting for evaluation noise. Given that LLM-as-judge scores have inherent variance, this is more statistically sound.

**Hamming** offers **voice agent A/B testing** with Shadow Mode — you can compare two prompt versions against the same production traffic, which eliminates the confound of different test scenarios producing different results.

**Roark** provides **scheduled simulation runs** (run plans) so regression testing happens automatically on a cadence, not just when someone manually triggers a run.

### The gap

Voila's experiment system is **visually good but statistically naive**:

- **No significance testing**: A 1.0-point drop could be LLM judge variance rather than a real regression. Voila can't distinguish noise from signal. Coval's probabilistic approach handles this; Voila's threshold doesn't.
- **No prompt versioning**: Braintrust links experiments to specific prompt versions. Voila shows the system prompt in the comparison view but doesn't track prompt history — if you change the prompt and run a new experiment, the old prompt is overwritten.
- **No automated regression runs**: Roark runs scheduled simulations. Voila requires manual triggering.
- **No A/B testing against real traffic**: Hamming's Shadow Mode lets you compare prompt versions against production data. Voila compares against synthetic simulations, which may not represent real usage patterns.

### What's actually competitive

Voila's comparison UI is genuinely well-designed. The per-scenario breakdown with per-metric deltas, cost comparison, and token usage tracking gives a more complete picture than many competitors. The ability to compare cost and token usage alongside quality scores is particularly useful for teams optimizing for cost-performance tradeoffs.

---

## 6. Cost Tracking

### How Voila does it

Per-token, per-call cost tracking using hardcoded price tables in `src/lib/llm/models.ts`. Every simulation LLM call records `inputTokens` and `outputTokens` from the provider response, computes cost in cents, and stores it per conversation. Experiments aggregate costs across runs.

### How competitors do it

**Braintrust** tracks costs as part of their tracing infrastructure — every traced LLM call includes cost, and costs aggregate up through the trace hierarchy. Voice Lab specifically positions **cost optimization** as a key feature — helping teams evaluate whether cheaper models can maintain quality.

Most other competitors (Roark, Hamming, Cekura) don't emphasize cost tracking in their marketing, suggesting it's either not a focus or is bundled into their pricing model (you pay them per evaluation, not per LLM token).

### The gap

- **Evaluation costs not tracked**: When Voila evaluates a conversation (4+ judge LLM calls), those token costs aren't recorded. Only simulation costs are tracked.
- **No Deepgram costs**: Audio transcription costs (Deepgram charges per minute) are invisible.
- **Stale price tables**: There's an outdated `cost-tracker.ts` with old pricing alongside the current `models.ts`. Price tables need manual updates when providers change pricing.

### What's actually competitive

Voila's cost tracking is **ahead of most competitors** in this specific area. Per-token granularity with multi-provider pricing across Google, Groq, and OpenAI — displayed per-conversation and aggregated per-experiment — is useful information that most competitors either don't expose or charge for. The experiment comparison showing cost deltas is a practical feature for teams evaluating model migrations.

---

## Summary: Where Voila Actually Stands

| Area | Voila's Real Level | Competitors' Level | Gap Severity |
|------|-------------------|-------------------|--------------|
| Simulation engine | Working text-only prototype | Voice-level, concurrent, structured personas | **Critical** — Voila tests LLM text, competitors test deployed voice agents |
| Evaluation accuracy | Uncalibrated single-pass judge | Calibrated (95-96% human agreement), multi-step, domain-specific | **High** — Voila can't prove its scores are meaningful |
| Audio analysis | Transcript timing extraction | Acoustic analysis, emotion detection, 15-speaker diarization | **High** — Voila's "voice metrics" are really transcript metrics |
| Production observability | Ingest API only | Full tracing, dashboards, alerts, webhooks, shadow mode | **Critical** — Ingest without observability is a data sink |
| Experiment management | Good comparison UI, naive statistics | Probabilistic regression, prompt versioning, A/B on live traffic | **Medium** — UI is competitive, stats are not |
| Cost tracking | Per-token, multi-provider | Varies (some better, most don't expose it) | **Low** — Voila is actually ahead here |

### Voila's genuine moat (for now)

The **three-in-one architecture** (simulate + upload audio + evaluate both through the same pipeline) is real and no single competitor replicates it. But this moat erodes quickly:
- Roark already does monitoring + simulation
- Braintrust is general-purpose and absorbing voice features
- Any competitor could add audio upload in a sprint

### What would change the competitive position most

1. **Calibrate the judge** — even a small human-labeled validation set (50 conversations with human scores) would let Voila claim "X% human agreement" like Hamming's 95-96%. This is a credibility threshold, not just a feature.
2. **Quality dashboard with time-series** — makes the ingest API actually useful for production monitoring instead of just data storage.
3. **AI scenario generation** — the highest-impact demo feature. "Paste your prompt, get 20 test scenarios in 10 seconds" is a wow moment that Coval and Cekura already deliver.

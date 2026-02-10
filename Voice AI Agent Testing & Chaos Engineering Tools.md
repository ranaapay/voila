# Voice AI Agent Testing & Chaos Engineering Tools

## Voice AI Testing Startups

### Bluejay

[https://getbluejay.ai](https://getbluejay.ai/)

YC X25-backed quality assurance platform for AI agents (raised $4M seed led by Floodgate, August 2025). 5-person team based in San Francisco. Tagline: "Stop Vibe Testing. Quality is Engineered."

**How it works:** Bluejay simulates customer interactions before release by creating hyper-realistic digital humans with varied languages, accents, background noise, tone, and emotions. Claims to "simulate 1 month of customer interaction in 5 minutes." Positions itself as an independent, third-party arbiter of agent quality — "the scoreboard, not the player."

**Key features:**
- Scenario-based simulations that pressure-test every possible outcome, failure condition, and edge case
- Production observability for post-deployment monitoring
- Adversarial testing and red teaming for safety and compliance
- Security and compliance evaluation as core pillars
- Performance regression prevention

**Integrations:** Tech stack includes WebRTC, Deepgram, OpenAI, AWS Lambda, Redis, React, TypeScript, Python. Supports voice and chat AI agents.

**Notable customers/projects:** Powered testing for the Netflix x Doritos x Stranger Things consumer voice AI activation (~400k calls handled). Hosted events with LiveKit, Twilio, Groq, and Rime.

**Unique differentiators:** Positions as a third-party QA standard rather than a tool vendor. Focus on both pre-deployment testing and production observability. Strong community presence through Voice AI events and the "Skywatch" podcast.

---

### Braintrust

[https://www.braintrust.dev](https://www.braintrust.dev/)

AI observability platform for evaluating and improving AI in production (raised $41.1M total: $5.1M seed from Greylock, $36M Series A led by a16z in October 2024). Founded 2023, 72 employees, based in San Francisco.

**How it works:** Braintrust connects evals and observability in one workflow. For voice agents specifically, it evaluates the entire pipeline — from audio input through speech recognition, language understanding, and response generation. Supports both offline evals (pre-deployment testing against datasets) and online evals (scoring live requests in production).

**Key features:**
- Voice agent evaluation covering speech recognition quality, conversational coherence, response latency, accent handling, and interruption management
- Multi-turn conversation testing with realistic conversation state
- AI agent "Loop" for automating dataset generation, scorer suggestions, and production data analysis
- Experiment management with side-by-side comparison of prompts, models, and configurations
- LLM-as-judge evaluations with custom and pre-built scorers
- Comprehensive logging and tracing (powered by their custom "Brainstore" database, claimed 24x faster)
- Prompt playground and prompt versioning/deployment
- Custom annotation UIs (vibe-codeable)
- MCP servers and Slack integration
- Claude Code integration for two-way trace flow

**Integrations:** Framework-agnostic (LangChain, Vercel AI SDK, raw API calls, etc.). Native SDKs for multiple languages. SOC 2 compliant. Integrates with OpenAI Realtime API for audio evaluation.

**Notable customers:** Notion, Stripe, Zapier, Vercel, Ramp, Airtable, Instacart, Coda, Navan, Retool.

**Unique differentiators:** Not voice-specific — it's a general AI observability platform with strong voice evaluation capabilities. Significantly larger and better-funded than voice-only competitors. Cross-functional accessibility for non-technical team members. Enterprise-grade with self-hosting options.

---

### Hamming AI

[https://hamming.ai](https://hamming.ai/)

YC-backed enterprise platform for voice agent testing, monitoring, and governance (raised $4.3M total: $500K pre-seed from YC, $3.8M seed in December 2024). Founded 2024, 10 employees, based in San Francisco. Legal entity: Forward Inc.

**How it works:** All-in-one platform covering the full voice AI lifecycle — automated pre-deployment testing, production call analytics, compliance governance, and real-time monitoring. Uses a two-step evaluation pipeline achieving 95-96% agreement with human evaluators.

**Key features:**
- **Automated Testing:** Test suite generation, AI voice agent testing with 1000+ concurrent call simulations, concurrency load testing, IVR testing
- **Call Analytics:** Call quality reports, health checks, voice agent A/B testing, actionable alerts
- **Compliance:** Red-teaming, compliance reports
- **Voice Agent Monitoring:** Real-time monitoring, end-to-end observability, operational insights
- **Prompt Management:** Prompt playground and prompt management tools
- Shadow Mode testing (similar to Tesla's self-driving approach — runs evaluations on live traffic without affecting users)
- SOC 2 compliant (achieved December 2025)

**Integrations:** Works with various voice AI platforms. Competitors listed as Defined.ai, Vozy, OTO Systems, Cognigy. Tech stack: OpenAI, TypeScript, PostgreSQL, Python, Tailwind.

**Notable customers:** Luma (healthcare), Netomi (customer service automation), Augment (logistics operations), Maven AGI (customer support automation), Lorikeet (complex support workflows), Grove (clinical trial automation).

**Unique differentiators:** Shadow Mode testing is a distinctive approach. Strong healthcare focus with HIPAA compliance guidance. Produces "The Voice Loop" podcast. Combines testing, analytics, compliance, and monitoring in a single platform.

---

### Cekura

[https://www.cekura.ai](https://www.cekura.ai/)

YC-backed automated QA platform for voice and chat AI agents (raised $2.4M, July 2025). #1 on Product Hunt.

**How it works:** End-to-end testing and observability for conversational AI. Teams describe scenarios, Cekura generates thousands of test cases from a built-in library, runs parallel calls with diverse synthetic personas, and provides actionable evaluation metrics. Replaces manual QA with automation-first evaluation.

**Key features:**
- Library of thousands of pre-built test scenarios plus custom scenario creation
- Parallel calling for fast evaluation (actionable results in minutes)
- Custom voice personas with varied accents (American, British, Indian, German, etc.), genders, and conversational styles
- Automated scenario generation from agent descriptions or prompts
- Metrics framework: instruction following, latency, interruptions, CSAT, sentiment, voice quality, speech clarity, tool-call accuracy
- Stress testing and load testing
- Drop-off and transfer analysis
- Regression testing for prompt changes
- Production call monitoring
- Both voice and chat agent support

**Integrations:** Direct integrations with Synthflow, Bland, Vapi, Retell, Cisco, LiveKit, Pipecat, ElevenLabs.

**Notable customers:** 70+ conversational AI companies including Retell AI, Jotform, Traba, ZyraTalk, OpenPhone, Xsell.

**Unique differentiators:** Broadest set of direct voice platform integrations. Library-based scenario approach for quick start. Strong focus on diverse persona simulation (accents, background noise, broken English, one-word answers, impatient users). Both pre-production and production monitoring.

---

### Coval

[https://www.coval.dev](https://www.coval.dev/)

AI simulation and evaluation platform for voice and chat agents (raised $3.3M seed led by MaC Ventures, January 2025; with participation from General Catalyst, Y Combinator, Fortitude Ventures, Pioneer Fund, and Lombard Street Ventures). Founded by Brooke Hopkins, former tech lead at Waymo's evaluation infrastructure team.

**How it works:** Coval simulates thousands of real-world scenarios from a few test cases. It chats with your agent to generate diverse test cases covering edge cases and unexpected user behaviors. Supports the full lifecycle: simulate → observe → review. Tests agents through both text and voice channels, including phone calls.

**Key features:**
- AI-powered simulation: generates thousands of scenarios from a few test cases
- Voice and chat compatibility with customizable voices and environments
- Customizable scenario testing using prompts, transcripts, workflows, or audio inputs
- Automated evaluations with built-in and custom metrics (latency, accuracy, tool-call effectiveness, instruction compliance)
- Regression tracking with transcripts, audio replays, and prompt change comparison
- Production monitoring with live agent performance logging and threshold-based alerts
- Human-in-the-loop labeling for nuanced performance analysis
- Persona-based testing (confused customer, impatient customer, interruptive customer, standard customer)
- Metrics tracked: latency, turn count, audio duration, intent recognition, credit card actions, and custom metrics

**Integrations:** Pipecat integration (via Daily/Pipecat Cloud). Developer-first with SDK/API access. Works with contact centers, healthcare assistants, sales/booking flows, and voice-enabled apps.

**Testing approach:** Probabilistic evaluation rather than deterministic pass/fail. Multi-turn conversation simulation. Hierarchical metrics framework for nuanced assessment. CI/CD integration for catching failures before launch.

**Unique differentiators:** Waymo engineering heritage — founder Brooke Hopkins led Waymo's evaluation infrastructure, applying autonomous vehicle simulation principles to conversational AI. Human-in-the-loop labeling capability. Strong emphasis on regression tracking with audio replay. Developer-first design philosophy. TechCrunch-covered launch.

---

### Roark AI

[https://roark.ai](https://roark.ai/)

YC-backed voice AI testing and QA platform. Positioned as the "Datadog for Voice." Has processed 10 million+ minutes of calls.

**How it works:** Two-pillar platform: (1) Monitoring & Evaluation for production observability, and (2) Simulations & Testing for pre-deployment QA. Creates realistic conversation simulations by defining personas (who's calling), scenarios (what they want), target agents, and evaluators (success metrics). Orchestrates test calls and provides comprehensive results.

**Key features:**
- **Monitoring & Evaluation (Observability):**
  - 40+ built-in call metrics and events (latency, instruction-following, repetition detection, sentiment, custom metrics)
  - Multi-speaker analysis supporting up to 15 speakers with automatic speaker identification
  - Emotion models and vocal cue detection
  - Fine-tuned ASR (automatic speech recognition)
  - Custom event detection (customer verification, appointment scheduling, payment processing)
  - Dashboards, scheduled reports, smart alerts, and webhook triggers
- **Simulations & Testing (QA):**
  - Inbound and outbound call simulation
  - Persona and scenario-based testing
  - Run plans and scheduled simulation runs
  - Simulation identification for filtering test traffic
  - Best-in-class evaluators: compliance (HIPAA), instruction following, tool call accuracy
  - Automated evaluation via webhooks on every call completion

**Integrations:** Node.js SDK, Python SDK, custom integrations via webhooks, IP whitelisting, voice platform integrations. Worked with Mastra for building and monitoring voice agents.

**Notable customers:** Radiant Graph, Strala, Podium, BrainCX, Aircall.

**Unique differentiators:** "Datadog for Voice" positioning. Deepest observability feature set with 40+ built-in metrics. Multi-speaker analysis (up to 15 speakers) is unique in the space. Emotion model and vocal cue detection. Processes 10M+ minutes of calls — claims to have "seen every failure imaginable."

---

## Open Source Tools

### agent-chaos

[https://github.com/deepankarm/agent-chaos](https://github.com/deepankarm/agent-chaos)

Open source chaos engineering framework specifically for AI agents. 19 stars. Apache 2.0 license. Created by Deepankar Mahapatro out of frustrations building reliable agents at scale.

**How it works:** Defines conversation scenarios with baselines (happy-path) and variants (chaos-injected), uses a `Turn`-based structure for multi-turn conversations, and applies chaos at specific turns or call counts using the `at()` helper. Integrates with LLM-as-judge evaluation frameworks to assess response quality under failure conditions.

**Chaos types supported:**
- **LLM-level failures:** Rate limiting, server errors (5xx), timeouts, stream interruptions (mid-response cuts, delayed token delivery), slow chunk transmission
- **Tool-level failures:** Error responses, timeouts, data mutations/corruption, semantic failures (empty responses, wrong data types, malformed JSON)
- **User input chaos:** Prompt injection testing

**Key features:**
- Scenario-based testing with baseline/variant pattern
- Granular failure injection at specific conversation turns
- Built-in assertions: `MaxTotalLLMCalls`, `AllTurnsComplete`, `TokenBurstDetection`, `CompletesWithin(seconds)`
- Fuzzing capability via `fuzz_chaos` function with `ChaosSpace` configuration for randomized chaos combinations
- Complete e-commerce support agent example with visualization dashboards

**Evaluation integrations:**
- DeepEval metrics (GEval and others)
- Pydantic Evals evaluators (LLMJudge with rubrics and thresholds)

**Current support:** Anthropic SDK models. Multi-turn agent conversations. **Planned:** OpenAI and Gemini model support.

**Unique differentiators:** Addresses failures that traditional chaos tools (Chaos Monkey, Gremlin) cannot handle because they operate at infrastructure level, not LLM/agent level. The only open source tool focused specifically on AI agent chaos engineering. Fuzzing capability enables automated discovery of failure modes without manual scenario specification.

---

### Voice Lab

[https://github.com/saharmor/voice-lab](https://github.com/saharmor/voice-lab)

Open source testing and evaluation framework for voice agents. 162 stars, 13 forks. Apache 2.0 license. Created by Sahar Mor (ex-Stripe, AI researcher/angel investor based in San Francisco).

**How it works:** Focuses on the text/LLM components of voice agents — specifically testing underlying language models and prompts rather than audio processing. Uses JSON-based test scenario definitions with system prompts, initial messages, tool calls, success criteria, and user personas. Supports LLM-as-a-Judge scoring for custom metrics.

**Key features:**
- Custom metrics definition in JSON format with LLM-as-a-Judge scoring
- Performance tracking across different configurations
- Model migration and cost optimization: evaluate smaller/cheaper models for cost-latency improvements with comparative analysis tables
- Systematic prompt variation testing
- Diverse user type and interaction style simulation
- Edge case verification
- Web-based configuration editor for scenario generation
- Cost-effectiveness monitoring for model selection

**Architecture:**
- Python-based with OpenAI API integration
- JSON-based test scenario configuration (`test_details.json`)
- Separate modules: `core`, `eval_agent`, `llm_testing`, `speech_testing`
- Web UI available via separate `voice-lab-ui` repository

**Testing approach:** Primarily LLM-level evaluation (prompt testing, model comparison) rather than end-to-end voice call simulation. Good for systematically comparing prompts and models before committing to production changes.

**Unique differentiators:** Only open source tool focused on voice agent evaluation with a structured framework. Strong cost optimization angle — helps teams evaluate whether cheaper models can maintain quality. Referenced in major open-source AI agent ecosystem guides. Lightweight and focused compared to commercial alternatives.

---

## Related Tools (Not Directly Voice AI Testing)

### Vapi

[https://vapi.ai](https://vapi.ai/)

Voice agent development platform with built-in testing capabilities. Allows teams to design test suites of simulated voice agents to identify hallucination risks before production. Includes A/B testing for prompt variations.

### Awesome AI Agent Testing

[https://github.com/chaosync-org/awesome-ai-agent-testing](https://github.com/chaosync-org/awesome-ai-agent-testing)

Curated list of resources for testing AI agents including frameworks, methodologies, benchmarks, and best practices. Covers chatbots, voice assistants, and various agent categories.

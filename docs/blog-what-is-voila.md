# Your AI Agent Sounds Great in the Demo. But Does It Actually Work?

You've built an AI voice agent. It handles customer calls, books appointments, answers questions. In your demo, it's flawless. But what happens when a real customer calls, mumbles their account number, goes off-topic mid-sentence, and then asks something your agent was never trained for?

You don't know. And that's the problem.

Most teams building AI agents today test them the way we tested websites in 2005: manually, sporadically, and with crossed fingers. Someone on the team calls the agent, runs through a script, says "looks good," and ships it. No systematic testing. No objective scoring. No way to catch regressions before users do.

Voila exists to fix that.

## What Voila Does

Voila is a testing and evaluation platform for AI agents. It answers a simple question: **is your agent actually good at its job?**

It does this through two complementary approaches:

**Simulated conversations.** You define your agent (its system prompt, its model, its personality) and a set of scenarios (a customer persona, a goal, success criteria). Voila then generates realistic multi-turn conversations between your agent and a simulated caller, automatically. No human in the loop. Run ten scenarios, a hundred, whatever you need.

**Real audio evaluation.** Have actual call recordings? Upload them. Voila transcribes the audio, extracts voice-specific features like response latency and speech patterns, and evaluates the conversation just like it would a simulated one.

Both paths feed into the same evaluation pipeline: an LLM-as-judge system that scores every conversation across multiple quality dimensions. You get objective, consistent, repeatable assessments of how well your agent performs.

```
Agent + Scenarios  -->  Simulated Conversations  --+
                                                    +--> LLM-as-Judge --> Scores
Real Call Recordings  -->  Transcription  ----------+
```

## How It Actually Works

Let's walk through the three core pieces.

### 1. The Simulation Engine

When you set up a test in Voila, you configure two things: an **agent** and one or more **scenarios**.

An agent is straightforward: a system prompt, a model (Gemini, Llama, GPT-4o, etc.), and parameters like temperature. This mirrors how most teams configure their production agents.

A scenario describes the other side of the conversation: a caller persona ("frustrated customer who was overcharged"), a goal ("get a refund for the duplicate charge"), and success criteria ("agent processes refund and confirms the amount"). Think of it as a test case, but for conversations instead of functions.

Voila then runs the simulation. A separate LLM plays the role of the caller, staying in character and pursuing the defined goal. Your agent responds as it would in production. They go back and forth, turn by turn, until the conversation reaches a natural conclusion or hits a maximum turn limit.

The result is a realistic multi-turn transcript that tests how your agent handles that specific situation. Run enough scenarios and you get broad coverage of your agent's capabilities and failure modes.

### 2. The Evaluation Engine

Raw transcripts are useful, but what you really need are scores. Is this conversation *good*? Did the agent do its job? Where did it fall short?

Voila uses an LLM-as-judge approach. A separate, powerful language model reads the full transcript along with the agent's instructions and scenario context, then scores the conversation on multiple dimensions.

Out of the box, Voila evaluates four content metrics:

- **Task Completion** -- Did the agent achieve the caller's goal?
- **Instruction Following** -- Did the agent stick to its system prompt?
- **Conversation Naturalness** -- Did the exchange feel human?
- **Hallucination Detection** -- Did the agent make things up?

For uploaded audio, four additional voice metrics kick in:

- **Response Latency** -- How quickly did the agent respond?
- **Speech Naturalness** -- Did the pacing and rhythm feel natural?
- **Turn-Taking Quality** -- Were transitions between speakers clean?
- **Voice Consistency** -- Did the agent maintain a stable tone?

Every metric produces a score on a 0-10 scale with written reasoning explaining why it received that score. You can also define custom metrics with your own rubrics -- if you need to evaluate HIPAA compliance or brand voice adherence, you write the rubric and Voila's judge evaluates against it.

The voice metrics are worth highlighting. When you upload audio, Voila doesn't just evaluate the transcript text. It uses Deepgram to extract quantitative audio features -- response latency in milliseconds, words per minute, silence ratios, overlap durations -- and injects that data directly into the judge prompt. The evaluator reasons about concrete numbers, not just words on a page.

### 3. Experiments and Regression Detection

Testing once is useful. Testing over time is essential.

Voila's experiment system lets you compare test runs side by side. Change your agent's system prompt, swap to a cheaper model, adjust the temperature -- then run the same scenarios again and see exactly what changed.

The comparison view shows:
- Configuration diffs (what you changed between runs)
- Score deltas per metric and per scenario (color-coded, so regressions jump out)
- Cost and token usage differences (so you can weigh quality against cost)
- Automatic regression flags when scores drop significantly from your baseline

This is where Voila becomes part of your development workflow rather than a one-off tool. You maintain a baseline of quality scores. Every time you make a change, you run your scenarios and check for regressions. It's CI for conversations.

## The Architecture Under the Hood

For the technically curious, here's what powers Voila.

**Multi-provider LLM routing.** Voila supports Google Gemini, Groq (Llama, Gemma), and OpenAI (GPT-4o) through a unified client. Your agent can use any supported model. The simulation caller defaults to Llama 3.1 on Groq (fast and cheap), and the evaluation judge uses Llama 3.3 70B on Groq (capable and cost-effective). Swap models with a dropdown.

**Per-token cost tracking.** Every LLM call -- simulation and evaluation -- is tracked at the token level with per-model pricing. You see exactly what each test run costs, broken down by conversation. When you compare two runs in an experiment, you see the cost delta alongside the quality delta.

**Audio pipeline.** Upload a recording, and Voila sends it to Deepgram Nova 2 for transcription with speaker diarization. It then extracts timing features from word-level timestamps, maps speakers to roles (caller vs. agent), and feeds everything into the evaluation engine.

**Analytics dashboard.** Score trends over time, distribution histograms, pass rate tracking, per-metric averages, and agent comparison charts. You get a picture of how your agents perform not just on a single run, but over your entire testing history.

**Production conversation import.** A REST API endpoint lets you push production call transcripts directly into Voila. Each imported conversation gets the same LLM-as-judge evaluation that simulated conversations receive. Deduplication via external IDs means you can safely re-send without double-counting.

The stack is Next.js with SQLite (via Drizzle ORM), which means it runs locally with zero infrastructure. Clone the repo, add an API key, and you have a testing platform running on your machine in under a minute.

## Why This Matters

The AI agent space is moving fast. Teams are shipping voice agents for customer support, sales, healthcare, finance -- high-stakes domains where a bad conversation isn't just an annoyance, it's a liability.

But the tooling hasn't kept up. Most teams are still eyeballing transcripts and hoping for the best. Voila brings the same rigor to AI agent testing that tools like Jest and Cypress brought to web development: automated, repeatable, measurable quality assurance.

The combination of simulated testing and real audio evaluation in a single platform means you can test before you ship *and* validate after you deploy. Same metrics. Same evaluation pipeline. Same dashboard.

Your AI agent might sound great in the demo. Voila tells you if it actually works.

---

*Voila is open source and runs locally. Get started at [github link].*

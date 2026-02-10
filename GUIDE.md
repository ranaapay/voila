# How to Use Voila

Voila tests your conversational AI agents by simulating realistic multi-turn conversations and scoring the results. This guide walks through the full workflow.

## Prerequisites

Before you start, make sure you've completed setup:

```bash
npm install
cp .env.example .env.local
# Add your OPENAI_API_KEY to .env.local
npm run db:push
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to access the dashboard.

---

## Step 1: Create an Agent

An agent represents the AI you want to test. Navigate to **Agents > New Agent** (or click "New Agent" on the dashboard).

Fill in the form:

| Field | Required | What to enter |
|---|---|---|
| **Name** | Yes | A recognizable label, e.g. "Customer Support Agent v2" |
| **Description** | No | Brief context for your team |
| **System Prompt** | Yes | The full system prompt your agent uses in production |
| **Model** | Yes | GPT-4o (more capable) or GPT-4o Mini (faster, cheaper) |
| **Temperature** | No | 0.0 = deterministic, 0.7 = balanced (default), 2.0 = creative |

Click **Create Agent**.

**Tip:** Copy your production system prompt exactly. The evaluation judges how well the agent follows it.

---

## Step 2: Create Scenarios

Scenarios define who is calling and what they want. Navigate to **Scenarios > New Scenario**.

Fill in the form:

| Field | Required | What to enter |
|---|---|---|
| **Name** | Yes | Short label, e.g. "Book a restaurant reservation" |
| **Description** | No | Internal notes about this test case |
| **Persona Description** | Yes | Who the caller is and how they behave. E.g. "A busy professional who wants to book a table for 4 at an Italian restaurant this Friday evening. They're impatient and want quick answers." |
| **Goal** | Yes | What the caller is trying to accomplish. E.g. "Successfully reserve a table for 4 people on Friday at 7pm." |
| **Success Criteria** | No | How to determine if the goal was met. E.g. "Agent confirms date, time, party size, and provides a confirmation number." |
| **Initial Message** | No | A custom opening line. Leave blank to let the simulated caller generate one from the persona. |
| **Max Turns** | No | Conversation length limit (default: 20). Lower for simple tasks, higher for complex ones. |
| **Tags** | No | Comma-separated labels for filtering, e.g. "booking, happy-path" |

Click **Create Scenario**.

**Recommended scenarios to start with:**
- A straightforward happy-path case
- An edge case (caller changes their mind, asks something unexpected)
- A difficult caller (vague requests, impatient, confused)

---

## Step 3: Run a Test

Navigate to **Test Runs > New Test Run** (or click "New Test Run" on the dashboard).

1. **Run Name** — Give it a descriptive name like "Support Agent v2 — baseline"
2. **Agent** — Select the agent to test from the dropdown
3. **Scenarios** — Check one or more scenarios. Use the search bar to filter by name or goal.

Click **Create & Start Run**.

### What happens during execution

For each scenario, Voila:

1. **Simulates a conversation** — A GPT-4o-mini caller plays the persona and talks to your agent back and forth until the goal is reached, the conversation ends, or max turns is hit.
2. **Evaluates the conversation** — GPT-4o acts as a judge and scores the transcript on each metric independently.
3. **Computes results** — Scores are normalized, averaged, and a pass/fail verdict is determined.

A progress bar shows real-time status. The page polls every 2 seconds — no need to refresh.

---

## Step 4: Review Results

Once the run completes, you'll see a results summary:

- **Aggregate Score** — Average across all conversations (0-10 scale)
- **Conversations** — How many completed vs total
- **Tokens Used** — Total token consumption
- **Cost** — Total cost in dollars

Below the summary is a **conversations table** showing each scenario's result:

| Column | Meaning |
|---|---|
| Scenario | Which scenario was tested |
| Status | Completed or failed |
| Turns | How many back-and-forth exchanges occurred |
| Score | Overall evaluation score for this conversation |
| Pass/Fail | PASS if all metrics succeeded and score >= 6, FAIL otherwise |

### Conversation Detail

Click any row to see the full detail:

- **Left panel: Transcript** — The complete conversation with caller messages on the left and agent responses on the right.
- **Right panel: Evaluation Scores** — Each metric with its score, max score, and the judge's reasoning for that score.

The reasoning is the most valuable part — it tells you exactly what the agent did well or poorly.

---

## Step 5: Manage Metrics

Navigate to **Metrics** to view and manage evaluation criteria.

Voila ships with 4 default metrics:

| Metric | What it measures |
|---|---|
| **Task Completion** | Did the agent help the caller achieve their goal? |
| **Instruction Following** | Did the agent stay within its system prompt guidelines? |
| **Conversation Naturalness** | Did responses sound human and conversational? |
| **Hallucination Detection** | Did the agent invent information or make false claims? |

Default metrics cannot be deleted but can be edited. You can create **custom metrics** with:

- **Name** — Metric identifier
- **Rubric** — Detailed scoring guidelines the judge follows
- **Score Range** — Maximum score (default: 10). Scores are normalized to a 0-10 scale for the overall average regardless of each metric's range.

---

## Iterating on Your Agent

The typical workflow is:

1. **Run a baseline test** with your current system prompt
2. **Read the judge's reasoning** to identify weak points
3. **Update your agent's system prompt** to address issues
4. **Run the same scenarios again** to compare
5. **Repeat** until scores consistently pass

### What the scores mean

- **8-10:** Strong performance, agent handles the scenario well
- **6-7.9:** Acceptable but has room for improvement
- **4-5.9:** Noticeable issues — read the reasoning carefully
- **Below 4:** Significant problems that need attention
- **Score 0 on a metric:** Evaluation failed entirely (counts as failure in overall score)

### Pass/Fail logic

A conversation **passes** when:
- No metric scored 0 (no evaluation failures)
- The normalized overall score is >= 6

---

## Tips

- **Start small.** 2-3 scenarios and the default metrics are enough for a first run.
- **Write specific personas.** "A confused elderly person calling about their bill" produces more realistic conversations than "A customer."
- **Use success criteria.** They help the judge make clearer pass/fail determinations.
- **Check costs.** Each conversation uses tokens for simulation (GPT-4o-mini) and evaluation (GPT-4o per metric). A run with 5 scenarios and 4 metrics makes ~25 LLM calls.
- **Compare runs.** Name your runs descriptively so you can track improvement over time on the dashboard.

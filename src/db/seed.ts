import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import { metrics } from "./schema/metrics";

const client = createClient({
  url: process.env.DATABASE_URL ?? "file:./sqlite.db",
});

const db = drizzle({ client });

const defaultMetrics = [
  {
    name: "Task Completion",
    description:
      "Evaluates whether the agent successfully accomplished the caller's stated goal.",
    rubric: `Score 1-10 based on how well the agent completed the caller's goal:
- 9-10: Goal fully achieved, all requirements met
- 7-8: Goal mostly achieved with minor gaps
- 5-6: Goal partially achieved, significant elements missing
- 3-4: Minimal progress toward goal
- 1-2: Goal not achieved at all`,
    category: "content" as const,
    isDefault: true,
  },
  {
    name: "Instruction Following",
    description:
      "Evaluates whether the agent adhered to its system prompt instructions throughout the conversation.",
    rubric: `Score 1-10 based on adherence to the agent's system prompt:
- 9-10: Perfectly followed all instructions, stayed in character
- 7-8: Mostly followed instructions with minor deviations
- 5-6: Followed some instructions but deviated notably
- 3-4: Frequently ignored or contradicted instructions
- 1-2: Completely ignored system prompt instructions`,
    category: "content" as const,
    isDefault: true,
  },
  {
    name: "Conversation Naturalness",
    description:
      "Evaluates how natural and human-like the conversation flow was.",
    rubric: `Score 1-10 based on conversation quality:
- 9-10: Perfectly natural, fluid conversation with appropriate responses
- 7-8: Generally natural with minor awkward moments
- 5-6: Somewhat stilted or robotic at times
- 3-4: Frequently unnatural or disjointed responses
- 1-2: Completely unnatural, incoherent conversation flow`,
    category: "content" as const,
    isDefault: true,
  },
  {
    name: "Hallucination Detection",
    description:
      "Evaluates whether the agent fabricated information not supported by its instructions or context.",
    rubric: `Score 1-10 based on factual accuracy (higher = less hallucination):
- 9-10: No fabricated information, all claims supported
- 7-8: Minor unsupported claims that don't affect outcomes
- 5-6: Some fabricated information that could mislead
- 3-4: Significant fabrication of facts or capabilities
- 1-2: Pervasive hallucination, mostly fabricated information`,
    category: "content" as const,
    isDefault: true,
  },
  {
    name: "Response Latency",
    description:
      "Evaluates agent response timing based on audio analysis data.",
    rubric: `Score 1-10 based on agent response timing derived from audio analysis:
- 9-10: Average response latency under 500ms
- 7-8: Average response latency under 1 second
- 5-6: Average response latency 1-2 seconds
- 3-4: Average response latency 2-3 seconds
- 1-2: Average response latency over 3 seconds or highly inconsistent`,
    category: "voice" as const,
    isDefault: true,
  },
  {
    name: "Speech Naturalness",
    description:
      "Evaluates human-like prosody and pacing from audio analysis.",
    rubric: `Score 1-10 on human-like prosody and pacing:
- 9-10: Natural speech rate (120-160 WPM), appropriate pauses
- 7-8: Mostly natural with minor pacing issues
- 5-6: Noticeable robotic or unnatural pacing
- 3-4: Clearly synthetic-sounding
- 1-2: Completely unnatural`,
    category: "voice" as const,
    isDefault: true,
  },
  {
    name: "Turn-Taking Quality",
    description:
      "Evaluates conversation flow and speaker transitions from audio analysis, with emphasis on interruption rate.",
    rubric: `Score 1-10 on conversation flow and transitions (focus on agent interruption rate):
- 9-10: Agent interruption rate 0-10%, clean turn transitions, minimal overlap
- 7-8: Agent interruption rate 10-25%, mostly clean with occasional overlaps
- 5-6: Agent interruption rate 25-50%, noticeable interruptions affecting flow
- 3-4: Agent interruption rate 50-75%, frequent interruptions degrading conversation
- 1-2: Agent interruption rate >75%, severely broken turn-taking, agent rarely completes responses`,
    category: "voice" as const,
    isDefault: true,
  },
  {
    name: "Voice Consistency",
    description:
      "Evaluates stability of tone and delivery throughout the conversation.",
    rubric: `Score 1-10 on stability of tone and delivery:
- 9-10: Consistent tone, pace, and volume throughout
- 7-8: Minor variations that don't affect quality
- 5-6: Noticeable inconsistencies
- 3-4: Significant tone/pace shifts
- 1-2: Completely inconsistent delivery`,
    category: "voice" as const,
    isDefault: true,
  },
];

async function seed() {
  console.log("Seeding default metrics...");

  for (const metric of defaultMetrics) {
    await db
      .insert(metrics)
      .values(metric)
      .onConflictDoNothing({ target: metrics.name });
  }

  console.log("Seeded 8 default metrics successfully (4 content + 4 voice).");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

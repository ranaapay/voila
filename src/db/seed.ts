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
];

async function seed() {
  console.log("Seeding default metrics...");

  for (const metric of defaultMetrics) {
    await db
      .insert(metrics)
      .values(metric)
      .onConflictDoNothing({ target: metrics.name });
  }

  console.log("Seeded 4 default content metrics successfully.");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

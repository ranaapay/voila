import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  agents,
  scenarios,
  testRuns,
  testRunScenarios,
  conversations,
  evaluations,
  evaluationScores,
  metrics,
  livekitSessions,
  voiceTelemetry,
} from "@/db/schema";
import {
  demoAgents,
  demoScenarios,
  demoTestRuns,
  demoTestRunScenarios,
  demoConversations,
  demoEvaluations,
  demoEvaluationScores,
  demoLivekitSessions,
  demoVoiceTelemetry,
} from "@/components/test-fab/demo-data";

// Default metrics (same as src/db/seed.ts but importable)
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

export async function POST() {
  if (process.env.NEXT_PUBLIC_SHOW_TEST_FAB !== "true") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // 1. Reset — delete everything
  await db.delete(voiceTelemetry);
  await db.delete(livekitSessions);
  await db.delete(evaluationScores);
  await db.delete(evaluations);
  await db.delete(conversations);
  await db.delete(testRunScenarios);
  await db.delete(testRuns);
  await db.delete(scenarios);
  await db.delete(agents);

  // 2. Seed default metrics (idempotent)
  for (const metric of defaultMetrics) {
    await db
      .insert(metrics)
      .values(metric)
      .onConflictDoNothing({ target: metrics.name });
  }

  // 3. Insert demo data in dependency order
  await db.insert(agents).values(demoAgents);
  await db.insert(scenarios).values(demoScenarios);
  await db.insert(testRuns).values(demoTestRuns);
  await db.insert(testRunScenarios).values(demoTestRunScenarios);
  await db.insert(conversations).values(demoConversations);
  await db.insert(evaluations).values(demoEvaluations);
  await db.insert(evaluationScores).values(demoEvaluationScores);
  await db.insert(livekitSessions).values(demoLivekitSessions);
  await db.insert(voiceTelemetry).values(demoVoiceTelemetry);

  return NextResponse.json({ success: true });
}

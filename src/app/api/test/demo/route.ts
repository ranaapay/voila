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
  experiments,
  experimentRuns,
  audioUploads,
  metrics,
  livekitSessions,
  voiceTelemetry,
} from "@/db/schema";
import { deleteUploadedFile } from "@/lib/audio/file-handler";
import {
  demoAgents,
  demoScenarios,
  demoTestRuns,
  demoTestRunScenarios,
  demoConversations,
  demoEvaluations,
  demoEvaluationScores,
  demoExperiments,
  demoExperimentRuns,
  demoAudioUploads,
  demoAudioUploadConversation,
  demoAudioUploadEvaluation,
  demoAudioUploadScores,
  demoLivekitSessions,
  demoLivekitConversation,
  demoLivekitEvaluation,
  demoLivekitScores,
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
      "Evaluates conversation flow and speaker transitions from audio analysis.",
    rubric: `Score 1-10 on conversation flow and transitions:
- 9-10: Clean turn transitions, minimal overlap, no interruptions
- 7-8: Mostly clean with rare minor overlaps
- 5-6: Some overlapping speech or awkward pauses
- 3-4: Frequent interruptions or long gaps
- 1-2: Severely broken turn-taking`,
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

export async function POST() {
  if (process.env.NEXT_PUBLIC_SHOW_TEST_FAB !== "true") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // 1. Reset — delete everything (same cascade as /api/test/reset)
  const uploads = await db
    .select({ filePath: audioUploads.filePath })
    .from(audioUploads);
  for (const upload of uploads) {
    if (upload.filePath) deleteUploadedFile(upload.filePath);
  }

  await db.delete(evaluationScores);
  await db.delete(evaluations);
  await db.delete(voiceTelemetry);
  await db.delete(conversations);
  await db.delete(livekitSessions);
  await db.delete(audioUploads);
  await db.delete(experimentRuns);
  await db.delete(experiments);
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
  await db.insert(experiments).values(demoExperiments);
  await db.insert(experimentRuns).values(demoExperimentRuns);

  // 4. Insert voice / audio demo data
  await db.insert(audioUploads).values(demoAudioUploads);
  await db.insert(livekitSessions).values(demoLivekitSessions);
  await db.insert(conversations).values([demoAudioUploadConversation, demoLivekitConversation]);
  await db.insert(voiceTelemetry).values(demoVoiceTelemetry);
  await db.insert(evaluations).values([demoAudioUploadEvaluation, demoLivekitEvaluation]);
  await db.insert(evaluationScores).values([...demoAudioUploadScores, ...demoLivekitScores]);

  return NextResponse.json({ success: true });
}

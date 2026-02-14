/**
 * Finalize a test run by aggregating conversation results.
 *
 * Called after each conversation completes (or fails) to check whether
 * the parent test run is done, and if so, compute aggregate scores.
 */

import { db } from "@/db";
import { testRuns, conversations, evaluations } from "@/db/schema";
import { eq, and, sql } from "drizzle-orm";

export async function finalizeTestRun(testRunId: string): Promise<void> {
  const run = await db.query.testRuns.findFirst({
    where: eq(testRuns.id, testRunId),
  });

  if (!run) {
    console.warn(`[finalizeTestRun] Run not found: ${testRunId}`);
    return;
  }

  // Count conversations by status
  const convos = await db
    .select({
      completed: sql<number>`coalesce(sum(case when ${conversations.status} = 'completed' then 1 else 0 end), 0)`,
      failed: sql<number>`coalesce(sum(case when ${conversations.status} = 'failed' then 1 else 0 end), 0)`,
    })
    .from(conversations)
    .where(eq(conversations.testRunId, testRunId));

  const completed = convos[0].completed ?? 0;
  const failed = convos[0].failed ?? 0;
  const done = completed + failed;

  // Gather evaluation scores for completed conversations
  const evals = await db
    .select({
      overallScore: evaluations.overallScore,
      tokensUsed: evaluations.tokensUsed,
      costCents: evaluations.costCents,
    })
    .from(evaluations)
    .where(
      and(
        eq(evaluations.testRunId, testRunId),
        eq(evaluations.status, "completed"),
      )
    );

  // Also sum tokens/cost from conversations themselves
  const convoTotals = await db
    .select({
      totalTokens: sql<number>`coalesce(sum(${conversations.tokensUsed}), 0)`,
      totalCost: sql<number>`coalesce(sum(${conversations.costCents}), 0)`,
    })
    .from(conversations)
    .where(eq(conversations.testRunId, testRunId));

  const scores = evals
    .map((e) => e.overallScore)
    .filter((s): s is number => s != null);

  const evalTokens = evals.reduce((sum, e) => sum + (e.tokensUsed ?? 0), 0);
  const evalCost = evals.reduce((sum, e) => sum + (e.costCents ?? 0), 0);

  const totalTokens = (convoTotals[0].totalTokens ?? 0) + evalTokens;
  const totalCost = (convoTotals[0].totalCost ?? 0) + evalCost;

  const aggregateScore =
    scores.length > 0
      ? scores.reduce((a, b) => a + b, 0) / scores.length
      : null;

  const scoreStdDev =
    scores.length > 1 && aggregateScore != null
      ? Math.sqrt(
          scores.reduce((sum, s) => sum + (s - aggregateScore) ** 2, 0) /
            (scores.length - 1)
        )
      : null;

  // Determine status
  let status: "pending" | "running" | "completed" | "failed" = run.status as "pending" | "running" | "completed" | "failed";
  if (done >= run.totalConversations && run.totalConversations > 0) {
    status = failed === run.totalConversations ? "failed" : "completed";
  } else if (done > 0) {
    status = "running";
  }

  await db
    .update(testRuns)
    .set({
      status,
      completedConversations: completed,
      aggregateScore: aggregateScore != null ? Math.round(aggregateScore * 100) / 100 : null,
      scoreStdDev: scoreStdDev != null ? Math.round(scoreStdDev * 100) / 100 : null,
      conversationScores: scores.length > 0 ? scores : null,
      totalTokensUsed: totalTokens,
      totalCostCents: Math.round(totalCost * 100) / 100,
      updatedAt: new Date(),
    })
    .where(eq(testRuns.id, testRunId));

  console.log(
    `[finalizeTestRun] ${testRunId}: ${done}/${run.totalConversations} done, ` +
    `score=${aggregateScore?.toFixed(2) ?? "N/A"}, status=${status}`
  );
}

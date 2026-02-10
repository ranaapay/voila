"use server";

import { db } from "@/db";
import { testRuns, evaluations, evaluationScores, agents, conversations } from "@/db/schema";
import { eq, desc, count, avg, and, gte, lte } from "drizzle-orm";

export interface DateRange {
  startDate?: Date;
  endDate?: Date;
}

function buildDateConditions(dateRange?: DateRange) {
  const conditions = [eq(testRuns.status, "completed")];
  if (dateRange?.startDate) {
    conditions.push(gte(testRuns.createdAt, dateRange.startDate));
  }
  if (dateRange?.endDate) {
    conditions.push(lte(testRuns.createdAt, dateRange.endDate));
  }
  return and(...conditions);
}

export async function getScoreTrend(dateRange?: DateRange) {
  const runs = await db
    .select({
      id: testRuns.id,
      name: testRuns.name,
      aggregateScore: testRuns.aggregateScore,
      createdAt: testRuns.createdAt,
      agentName: agents.name,
    })
    .from(testRuns)
    .leftJoin(agents, eq(testRuns.agentId, agents.id))
    .where(buildDateConditions(dateRange))
    .orderBy(desc(testRuns.createdAt));

  // Reverse so chart shows chronological order (oldest left, newest right)
  return runs.reverse().map((r) => ({
    id: r.id,
    name: r.name,
    score: r.aggregateScore,
    date: r.createdAt.toISOString(),
    agentName: r.agentName ?? "Unknown",
  }));
}

export async function getScoreDistribution(dateRange?: DateRange) {
  const conditions = [eq(evaluations.status, "completed")];
  if (dateRange?.startDate) {
    conditions.push(gte(evaluations.createdAt, dateRange.startDate));
  }
  if (dateRange?.endDate) {
    conditions.push(lte(evaluations.createdAt, dateRange.endDate));
  }
  const evals = await db
    .select({ overallScore: evaluations.overallScore })
    .from(evaluations)
    .where(and(...conditions));

  const buckets = Array.from({ length: 10 }, (_, i) => ({
    range: `${i}-${i + 1}`,
    count: 0,
  }));

  for (const e of evals) {
    if (e.overallScore !== null) {
      const clamped = Math.max(0, Math.min(10, e.overallScore));
      const idx = Math.min(Math.floor(clamped), 9);
      buckets[idx].count += 1;
    }
  }

  return buckets;
}

export async function getPassRateOverTime(dateRange?: DateRange) {
  // Single query with join instead of N+1
  const rows = await db
    .select({
      runId: testRuns.id,
      runName: testRuns.name,
      createdAt: testRuns.createdAt,
      passFail: evaluations.passFail,
    })
    .from(testRuns)
    .leftJoin(evaluations, eq(evaluations.testRunId, testRuns.id))
    .where(buildDateConditions(dateRange))
    .orderBy(desc(testRuns.createdAt));

  // Group by run, preserving insertion order
  const runMap = new Map<string, { name: string; date: Date; passed: number; total: number }>();

  for (const row of rows) {
    if (!runMap.has(row.runId)) {
      runMap.set(row.runId, {
        name: row.runName,
        date: row.createdAt,
        passed: 0,
        total: 0,
      });
    }
    const run = runMap.get(row.runId)!;
    if (row.passFail !== null) {
      run.total++;
      if (row.passFail === true) run.passed++;
    }
  }

  // Reverse for chronological order (oldest left)
  return Array.from(runMap.entries()).reverse().map(([id, data]) => ({
    id,
    name: data.name,
    date: data.date.toISOString(),
    passRate: data.total > 0 ? Math.round((data.passed / data.total) * 100) : 0,
    passed: data.passed,
    total: data.total,
  }));
}

export async function getMetricAverages(dateRange?: DateRange) {
  const conditions = [eq(evaluations.status, "completed")];
  if (dateRange?.startDate) {
    conditions.push(gte(evaluations.createdAt, dateRange.startDate));
  }
  if (dateRange?.endDate) {
    conditions.push(lte(evaluations.createdAt, dateRange.endDate));
  }
  const scores = await db
    .select({
      metricName: evaluationScores.metricName,
      avgScore: avg(evaluationScores.score),
      maxScore: evaluationScores.maxScore,
      scoreCount: count(),
    })
    .from(evaluationScores)
    .innerJoin(evaluations, eq(evaluationScores.evaluationId, evaluations.id))
    .where(and(...conditions))
    .groupBy(evaluationScores.metricName, evaluationScores.maxScore);

  return scores.map((s) => ({
    metric: s.metricName,
    average: s.avgScore !== null ? Number(s.avgScore) : 0,
    maxScore: s.maxScore,
    normalized: s.avgScore !== null && s.maxScore > 0
      ? (Number(s.avgScore) / s.maxScore) * 10
      : 0,
    count: s.scoreCount,
  }));
}

export async function getAgentComparison(dateRange?: DateRange) {
  const agentStats = await db
    .select({
      agentId: agents.id,
      agentName: agents.name,
      model: agents.model,
      avgScore: avg(testRuns.aggregateScore),
      runCount: count(testRuns.id),
    })
    .from(agents)
    .innerJoin(testRuns, eq(agents.id, testRuns.agentId))
    .where(buildDateConditions(dateRange))
    .groupBy(agents.id, agents.name, agents.model);

  return agentStats.map((a) => ({
    name: a.agentName,
    model: a.model,
    avgScore: a.avgScore !== null ? Number(a.avgScore) : 0,
    runs: a.runCount,
  }));
}

export async function getSummaryStats(dateRange?: DateRange) {
  const [totalRuns] = await db
    .select({ count: count() })
    .from(testRuns)
    .where(buildDateConditions(dateRange));

  const [totalConvos] = await db
    .select({ count: count() })
    .from(conversations)
    .where(eq(conversations.status, "completed"));

  const [overallAvg] = await db
    .select({ avg: avg(evaluations.overallScore) })
    .from(evaluations)
    .where(eq(evaluations.status, "completed"));

  const allEvals = await db
    .select({ passFail: evaluations.passFail })
    .from(evaluations)
    .where(eq(evaluations.status, "completed"));

  const totalEvals = allEvals.length;
  const passedEvals = allEvals.filter((e) => e.passFail === true).length;
  const passRate = totalEvals > 0 ? (passedEvals / totalEvals) * 100 : 0;

  return {
    completedRuns: totalRuns.count,
    completedConversations: totalConvos.count,
    averageScore: overallAvg.avg !== null ? Number(overallAvg.avg) : null,
    passRate: Math.round(passRate),
    totalEvaluations: totalEvals,
  };
}

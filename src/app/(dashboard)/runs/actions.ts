"use server";

import { db } from "@/db";
import {
  testRuns,
  testRunScenarios,
  agents,
  agentVersions,
} from "@/db/schema";
import { eq, desc, and, lt, ne, gte, lte } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function getTestRuns(filters?: {
  agentId?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  const conditions = [];

  if (filters?.agentId && filters.agentId !== "all") {
    conditions.push(eq(testRuns.agentId, filters.agentId));
  }
  if (filters?.status && filters.status !== "all") {
    conditions.push(eq(testRuns.status, filters.status as "pending" | "running" | "completed" | "failed"));
  }
  if (filters?.dateFrom) {
    conditions.push(gte(testRuns.createdAt, new Date(filters.dateFrom)));
  }
  if (filters?.dateTo) {
    // Add a day to include the entire end date
    const endDate = new Date(filters.dateTo);
    endDate.setDate(endDate.getDate() + 1);
    conditions.push(lte(testRuns.createdAt, endDate));
  }

  const runs = await db
    .select({
      id: testRuns.id,
      name: testRuns.name,
      status: testRuns.status,
      agentId: testRuns.agentId,
      agentName: agents.name,
      agentVersion: agentVersions.version,
      totalConversations: testRuns.totalConversations,
      completedConversations: testRuns.completedConversations,
      aggregateScore: testRuns.aggregateScore,
      totalTokensUsed: testRuns.totalTokensUsed,
      totalCostCents: testRuns.totalCostCents,
      createdAt: testRuns.createdAt,
    })
    .from(testRuns)
    .leftJoin(agents, eq(testRuns.agentId, agents.id))
    .leftJoin(agentVersions, eq(testRuns.agentVersionId, agentVersions.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(testRuns.createdAt));

  return runs;
}

export async function getTestRun(id: string) {
  return db.query.testRuns.findFirst({
    where: eq(testRuns.id, id),
    with: {
      agent: true,
      testRunScenarios: {
        with: {
          scenario: true,
        },
      },
      conversations: {
        with: {
          scenario: true,
          evaluations: {
            with: {
              scores: true,
            },
          },
        },
      },
    },
  });
}

export async function getTestRunProgress(id: string) {
  const run = await db.query.testRuns.findFirst({
    where: eq(testRuns.id, id),
    columns: {
      status: true,
      completedConversations: true,
      totalConversations: true,
      aggregateScore: true,
    },
  });
  return run;
}

export async function createTestRun(formData: FormData) {
  const name = formData.get("name") as string;
  const agentId = formData.get("agentId") as string;
  const scenarioIds = formData.getAll("scenarioIds") as string[];
  const mode = (formData.get("mode") as string) || "simulation";
  // livekitAgentName is optional now - both agents run locally
  const livekitAgentName = (formData.get("livekitAgentName") as string) || "local-agents";

  if (!name || !agentId || scenarioIds.length === 0) {
    redirect("/runs/new?error=Name%2C+agent%2C+and+at+least+one+scenario+are+required");
  }

  // Look up the latest agent version
  const [latestVersion] = await db
    .select({ id: agentVersions.id })
    .from(agentVersions)
    .where(eq(agentVersions.agentId, agentId))
    .orderBy(desc(agentVersions.version))
    .limit(1);

  const [run] = await db
    .insert(testRuns)
    .values({
      name,
      agentId,
      agentVersionId: latestVersion?.id ?? null,
      mode: mode as "simulation" | "voice",
      livekitAgentName: mode === "voice" ? livekitAgentName : undefined,
      status: "pending",
      totalConversations: scenarioIds.length,
    })
    .returning();

  for (const scenarioId of scenarioIds) {
    await db.insert(testRunScenarios).values({
      testRunId: run.id,
      scenarioId,
    });
  }

  revalidatePath("/runs");
  redirect(`/runs/${run.id}`);
}

const REGRESSION_THRESHOLD = 1.0;

export async function getRunRegression(runId: string) {
  const run = await db.query.testRuns.findFirst({
    where: eq(testRuns.id, runId),
    columns: {
      id: true,
      agentId: true,
      aggregateScore: true,
      createdAt: true,
      status: true,
    },
  });

  if (!run || run.status !== "completed" || run.aggregateScore === null) {
    return null;
  }

  // Find the most recent prior completed run for the same agent
  const [previousRun] = await db
    .select({
      id: testRuns.id,
      name: testRuns.name,
      aggregateScore: testRuns.aggregateScore,
    })
    .from(testRuns)
    .where(
      and(
        eq(testRuns.agentId, run.agentId),
        eq(testRuns.status, "completed"),
        ne(testRuns.id, run.id),
        lt(testRuns.createdAt, run.createdAt)
      )
    )
    .orderBy(desc(testRuns.createdAt))
    .limit(1);

  if (!previousRun || previousRun.aggregateScore === null) {
    return null;
  }

  const delta = run.aggregateScore - previousRun.aggregateScore;

  if (delta < -REGRESSION_THRESHOLD) {
    return {
      previousRunId: previousRun.id,
      previousRunName: previousRun.name,
      previousScore: previousRun.aggregateScore,
      currentScore: run.aggregateScore,
      delta,
    };
  }

  return null;
}

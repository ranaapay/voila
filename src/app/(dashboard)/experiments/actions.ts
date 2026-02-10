"use server";

import { db } from "@/db";
import {
  experiments,
  experimentRuns,
  testRuns,
  agents,
} from "@/db/schema";
import { eq, desc, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function getExperiments() {
  const rows = await db
    .select({
      id: experiments.id,
      name: experiments.name,
      description: experiments.description,
      createdAt: experiments.createdAt,
      runCount: sql<number>`count(${experimentRuns.id})`.as("run_count"),
    })
    .from(experiments)
    .leftJoin(experimentRuns, eq(experiments.id, experimentRuns.experimentId))
    .groupBy(experiments.id)
    .orderBy(desc(experiments.createdAt));

  return rows;
}

export async function getExperiment(id: string) {
  const experiment = await db.query.experiments.findFirst({
    where: eq(experiments.id, id),
    with: {
      experimentRuns: {
        with: {
          testRun: {
            with: {
              agent: true,
              conversations: {
                columns: {
                  id: true,
                  scenarioId: true,
                  status: true,
                  turnCount: true,
                  tokensUsed: true,
                  costCents: true,
                },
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
          },
        },
      },
    },
  });

  return experiment;
}

export async function getCompletedRuns() {
  const runs = await db
    .select({
      id: testRuns.id,
      name: testRuns.name,
      agentId: testRuns.agentId,
      agentName: agents.name,
      aggregateScore: testRuns.aggregateScore,
      createdAt: testRuns.createdAt,
    })
    .from(testRuns)
    .leftJoin(agents, eq(testRuns.agentId, agents.id))
    .where(eq(testRuns.status, "completed"))
    .orderBy(desc(testRuns.createdAt));

  return runs;
}

export async function createExperiment(formData: FormData) {
  const name = (formData.get("name") as string)?.trim();
  const description = (formData.get("description") as string)?.trim() || null;
  const runIds = formData.getAll("runIds") as string[];

  if (!name) {
    throw new Error("Experiment name is required");
  }
  if (runIds.length < 2) {
    throw new Error("At least 2 runs must be selected");
  }

  const [experiment] = await db
    .insert(experiments)
    .values({
      name,
      description,
    })
    .returning();

  for (const testRunId of runIds) {
    await db.insert(experimentRuns).values({
      experimentId: experiment.id,
      testRunId,
    });
  }

  revalidatePath("/experiments");
  redirect(`/experiments/${experiment.id}`);
}

export async function deleteExperiment(id: string) {
  await db.delete(experiments).where(eq(experiments.id, id));
  revalidatePath("/experiments");
  redirect("/experiments");
}

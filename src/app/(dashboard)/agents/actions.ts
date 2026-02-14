"use server";

import { db } from "@/db";
import { agents, agentVersions, testRuns, scenarios, conversations } from "@/db/schema";
import { createAgentSchema } from "@/types";
import { eq, desc, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function getAgents() {
  return db.query.agents.findMany({
    orderBy: (agents, { desc }) => [desc(agents.createdAt)],
  });
}

export async function getAgent(id: string) {
  return db.query.agents.findFirst({
    where: eq(agents.id, id),
  });
}

export async function createAgent(formData: FormData) {
  const raw = {
    name: formData.get("name") as string,
    description: (formData.get("description") as string) || undefined,
    systemPrompt: formData.get("systemPrompt") as string,
    model: formData.get("model") as string,
    temperature: formData.get("temperature"),
    passThreshold: formData.get("passThreshold"),
  };

  const parsed = createAgentSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  const [agent] = await db.insert(agents).values(parsed.data).returning();

  await db.insert(agentVersions).values({
    agentId: agent.id,
    version: 1,
    name: parsed.data.name,
    description: parsed.data.description,
    systemPrompt: parsed.data.systemPrompt,
    model: parsed.data.model,
    toolsConfig: parsed.data.toolsConfig,
    temperature: parsed.data.temperature,
    passThreshold: parsed.data.passThreshold,
  });

  revalidatePath("/agents");
  redirect("/agents");
}

export async function updateAgent(id: string, formData: FormData) {
  const raw = {
    name: formData.get("name") as string,
    description: (formData.get("description") as string) || undefined,
    systemPrompt: formData.get("systemPrompt") as string,
    model: formData.get("model") as string,
    temperature: formData.get("temperature"),
    passThreshold: formData.get("passThreshold"),
  };

  const parsed = createAgentSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  // Get the current max version number for this agent
  const [maxVersion] = await db
    .select({ maxVer: sql<number>`coalesce(max(${agentVersions.version}), 0)` })
    .from(agentVersions)
    .where(eq(agentVersions.agentId, id));

  const nextVersion = (maxVersion?.maxVer ?? 0) + 1;

  // Create a new version record
  await db.insert(agentVersions).values({
    agentId: id,
    version: nextVersion,
    name: parsed.data.name,
    description: parsed.data.description,
    systemPrompt: parsed.data.systemPrompt,
    model: parsed.data.model,
    toolsConfig: parsed.data.toolsConfig,
    temperature: parsed.data.temperature,
    passThreshold: parsed.data.passThreshold,
  });

  // Update the agent
  await db
    .update(agents)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(agents.id, id));

  revalidatePath("/agents");
  revalidatePath(`/agents/${id}`);
  redirect(`/agents/${id}`);
}

export async function deleteAgent(id: string) {
  await db.delete(agents).where(eq(agents.id, id));
  revalidatePath("/agents");
  redirect("/agents");
}

export async function getAgentVersions(agentId: string) {
  return db.query.agentVersions.findMany({
    where: eq(agentVersions.agentId, agentId),
    orderBy: (agentVersions, { desc }) => [desc(agentVersions.version)],
  });
}

export async function getAgentVersion(versionId: string) {
  return db.query.agentVersions.findFirst({
    where: eq(agentVersions.id, versionId),
  });
}

export async function getRunsForAgent(agentId: string) {
  const runs = await db
    .select({
      id: testRuns.id,
      name: testRuns.name,
      status: testRuns.status,
      agentId: testRuns.agentId,
      totalConversations: testRuns.totalConversations,
      completedConversations: testRuns.completedConversations,
      aggregateScore: testRuns.aggregateScore,
      createdAt: testRuns.createdAt,
      conversationCount: sql<number>`(select count(*) from ${conversations} where ${conversations.testRunId} = ${testRuns.id})`,
    })
    .from(testRuns)
    .where(eq(testRuns.agentId, agentId))
    .orderBy(desc(testRuns.createdAt));

  return runs;
}

export async function getScenariosForAgent(agentId: string) {
  return db.query.scenarios.findMany({
    where: eq(scenarios.agentId, agentId),
    orderBy: (scenarios, { desc }) => [desc(scenarios.createdAt)],
  });
}

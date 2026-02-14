"use server";

import { db } from "@/db";
import { scenarios } from "@/db/schema";
import { createScenarioSchema } from "@/types";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function getScenarios() {
  return db.query.scenarios.findMany({
    orderBy: (scenarios, { desc }) => [desc(scenarios.createdAt)],
  });
}

export async function getScenario(id: string) {
  return db.query.scenarios.findFirst({
    where: eq(scenarios.id, id),
  });
}

export async function createScenario(formData: FormData) {
  const tagsRaw = (formData.get("tags") as string) || "";
  const tags = tagsRaw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  const agentId = (formData.get("agentId") as string) || undefined;

  const raw = {
    agentId,
    name: formData.get("name") as string,
    description: (formData.get("description") as string) || undefined,
    personaDescription: formData.get("personaDescription") as string,
    goal: formData.get("goal") as string,
    successCriteria: (formData.get("successCriteria") as string) || undefined,
    initialMessage: (formData.get("initialMessage") as string) || undefined,
    maxTurns: formData.get("maxTurns"),
    tags,
  };

  const parsed = createScenarioSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  await db.insert(scenarios).values(parsed.data);

  if (agentId) {
    revalidatePath(`/agents/${agentId}`);
    redirect(`/agents/${agentId}?tab=scenarios`);
  }

  revalidatePath("/scenarios");
  redirect("/scenarios");
}

export async function updateScenario(id: string, formData: FormData) {
  const tagsRaw = (formData.get("tags") as string) || "";
  const tags = tagsRaw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  const raw = {
    name: formData.get("name") as string,
    description: (formData.get("description") as string) || undefined,
    personaDescription: formData.get("personaDescription") as string,
    goal: formData.get("goal") as string,
    successCriteria: (formData.get("successCriteria") as string) || undefined,
    initialMessage: (formData.get("initialMessage") as string) || undefined,
    maxTurns: formData.get("maxTurns"),
    tags,
  };

  const parsed = createScenarioSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  // Get existing scenario to preserve agentId
  const existing = await db.query.scenarios.findFirst({
    where: eq(scenarios.id, id),
    columns: { agentId: true },
  });

  await db
    .update(scenarios)
    .set({ ...parsed.data, agentId: existing?.agentId, updatedAt: new Date() })
    .where(eq(scenarios.id, id));

  const agentId = existing?.agentId;
  if (agentId) {
    revalidatePath(`/agents/${agentId}`);
    redirect(`/agents/${agentId}?tab=scenarios`);
  }

  revalidatePath("/scenarios");
  revalidatePath(`/scenarios/${id}`);
  redirect(`/scenarios/${id}`);
}

export async function deleteScenario(id: string) {
  const existing = await db.query.scenarios.findFirst({
    where: eq(scenarios.id, id),
    columns: { agentId: true },
  });

  const agentId = existing?.agentId;

  await db.delete(scenarios).where(eq(scenarios.id, id));

  if (agentId) {
    revalidatePath(`/agents/${agentId}`);
    redirect(`/agents/${agentId}?tab=scenarios`);
  }

  revalidatePath("/scenarios");
  redirect("/scenarios");
}

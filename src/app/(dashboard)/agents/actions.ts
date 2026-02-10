"use server";

import { db } from "@/db";
import { agents } from "@/db/schema";
import { createAgentSchema } from "@/types";
import { eq } from "drizzle-orm";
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

  await db.insert(agents).values(parsed.data);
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

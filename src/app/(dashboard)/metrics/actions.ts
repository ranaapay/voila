"use server";

import { db } from "@/db";
import { metrics } from "@/db/schema";
import { createMetricSchema } from "@/types";
import { eq, desc, and, not as drizzleNot } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function getMetrics() {
  return db.query.metrics.findMany({
    orderBy: [desc(metrics.isDefault), desc(metrics.createdAt)],
  });
}

export async function createMetric(formData: FormData) {
  const raw = {
    name: formData.get("name") as string,
    description: formData.get("description") as string,
    rubric: formData.get("rubric") as string,
    scoreRange: formData.get("scoreRange"),
  };

  const parsed = createMetricSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  await db.insert(metrics).values({ ...parsed.data, isDefault: false });
  revalidatePath("/metrics");
}

export async function updateMetric(id: string, formData: FormData) {
  const raw = {
    name: formData.get("name") as string,
    description: formData.get("description") as string,
    rubric: formData.get("rubric") as string,
    scoreRange: formData.get("scoreRange"),
  };

  const parsed = createMetricSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  await db
    .update(metrics)
    .set(parsed.data)
    .where(eq(metrics.id, id));

  revalidatePath("/metrics");
}

export async function deleteMetric(id: string) {
  // Only allow deleting non-default metrics
  const metric = await db.query.metrics.findFirst({
    where: eq(metrics.id, id),
  });

  if (metric?.isDefault) {
    return { error: "Cannot delete default metrics" };
  }

  await db.delete(metrics).where(eq(metrics.id, id));
  revalidatePath("/metrics");
}

"use server";

import { db } from "@/db";
import { conversations } from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export type ConversationSource = "simulation" | "import";

export interface ConversationFilters {
  source?: "all" | "simulation" | "import";
  passFail?: "all" | "pass" | "fail";
  scoreMin?: number;
  scoreMax?: number;
  search?: string;
  limit?: number;
  offset?: number;
}

export async function getAllConversations(filters: ConversationFilters = {}) {
  const results = await db.query.conversations.findMany({
    where: and(
      // Source filter
      filters.source && filters.source !== "all"
        ? eq(conversations.source, filters.source)
        : undefined,
    ),
    with: {
      agent: true,
      evaluations: true,
    },
    orderBy: desc(conversations.createdAt),
    limit: filters.limit ?? 100,
    offset: filters.offset ?? 0,
  });

  let mapped = results.map((c) => ({
    id: c.id,
    source: c.source as ConversationSource,
    agentName: c.agent?.name ?? null,
    overallScore: c.evaluations[0]?.overallScore ?? null,
    passFail: c.evaluations[0]?.passFail ?? null,
    turnCount: c.turnCount,
    createdAt: c.createdAt,
    metadata: c.metadata as { externalId?: string; tags?: string[] } | null,
  }));

  // Apply passFail filter
  if (filters.passFail && filters.passFail !== "all") {
    mapped = mapped.filter((c) =>
      filters.passFail === "pass" ? c.passFail === true : c.passFail === false
    );
  }

  // Apply score range filters
  if (filters.scoreMin !== undefined && !isNaN(filters.scoreMin)) {
    mapped = mapped.filter(
      (c) => c.overallScore !== null && c.overallScore >= filters.scoreMin!
    );
  }
  if (filters.scoreMax !== undefined && !isNaN(filters.scoreMax)) {
    mapped = mapped.filter(
      (c) => c.overallScore !== null && c.overallScore <= filters.scoreMax!
    );
  }

  // Apply search filter
  if (filters.search) {
    const q = filters.search.toLowerCase();
    mapped = mapped.filter((c) => {
      const label = c.agentName ?? "";
      return label.toLowerCase().includes(q);
    });
  }

  return { items: mapped, totalCount: mapped.length };
}

export async function getConversation(conversationId: string) {
  return db.query.conversations.findFirst({
    where: eq(conversations.id, conversationId),
    with: {
      agent: true,
      evaluations: {
        with: {
          scores: true,
        },
      },
    },
  });
}

export async function deleteConversation(conversationId: string) {
  const conversation = await db.query.conversations.findFirst({
    where: eq(conversations.id, conversationId),
  });

  if (!conversation) {
    throw new Error("Conversation not found");
  }

  await db.delete(conversations).where(eq(conversations.id, conversationId));

  revalidatePath("/conversations");
}

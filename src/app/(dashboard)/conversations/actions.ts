"use server";

import { db } from "@/db";
import { conversations, evaluations } from "@/db/schema";
import { eq, desc, inArray, and, gte, lte, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { deleteUploadedFile } from "@/lib/audio/file-handler";

export type ConversationSource = "upload" | "import" | "livekit";

export interface ConversationFilters {
  source?: "all" | "upload" | "import" | "livekit";
  passFail?: "all" | "pass" | "fail";
  scoreMin?: number;
  scoreMax?: number;
  search?: string;
  limit?: number;
  offset?: number;
}

export async function getAllConversations(filters: ConversationFilters = {}) {
  // Build the query with Drizzle's relational API for simpler joins
  const results = await db.query.conversations.findMany({
    where: and(
      // Only non-simulation conversations
      inArray(conversations.source, ["upload", "import", "livekit"]),
      // Source filter
      filters.source && filters.source !== "all"
        ? eq(conversations.source, filters.source)
        : undefined,
    ),
    with: {
      audioUpload: true,
      agent: true,
      evaluations: true,
    },
    orderBy: desc(conversations.createdAt),
    limit: filters.limit ?? 100,
    offset: filters.offset ?? 0,
  });

  // Map to output format and apply evaluation-level filters in JS
  // (score/passFail filters require evaluation join which is complex in Drizzle relational API)
  let mapped = results.map((c) => ({
    id: c.id,
    source: c.source as ConversationSource,
    fileName: c.audioUpload?.fileName ?? null,
    agentName: c.agent?.name ?? null,
    durationMs: c.audioUpload?.durationMs ?? null,
    overallScore: c.evaluations[0]?.overallScore ?? null,
    passFail: c.evaluations[0]?.passFail ?? null,
    turnCount: c.turnCount,
    createdAt: c.createdAt,
    audioUploadId: c.audioUploadId,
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
      const label =
        c.source === "import" ? (c.agentName ?? "") : (c.fileName ?? "");
      return label.toLowerCase().includes(q);
    });
  }

  return { items: mapped, totalCount: mapped.length };
}

export async function getConversation(conversationId: string) {
  return db.query.conversations.findFirst({
    where: eq(conversations.id, conversationId),
    with: {
      audioUpload: true,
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
  // Check for associated audio upload
  const conversation = await db.query.conversations.findFirst({
    where: eq(conversations.id, conversationId),
    with: { audioUpload: true },
  });

  if (!conversation) {
    throw new Error("Conversation not found");
  }

  // Delete audio file from filesystem if exists
  if (conversation.audioUpload?.filePath) {
    deleteUploadedFile(conversation.audioUpload.filePath);
  }

  // Delete DB records (cascade handles related records)
  await db.delete(conversations).where(eq(conversations.id, conversationId));

  revalidatePath("/conversations");
}

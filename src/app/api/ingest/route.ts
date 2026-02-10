import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  agents,
  conversations,
  evaluations,
  evaluationScores,
  metrics,
} from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { ingestConversationSchema } from "@/types";
import { evaluateConversation } from "@/lib/evaluation/engine";
import { validateApiKey } from "@/lib/auth/api-key";

export async function POST(request: Request) {
  if (!validateApiKey(request)) {
    return NextResponse.json(
      { error: "Unauthorized - Invalid or missing API key" },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const parsed = ingestConversationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { agentId, transcript, metadata, evaluate } = parsed.data;

  // Verify agent exists
  const agent = await db.query.agents.findFirst({
    where: eq(agents.id, agentId),
  });
  if (!agent) {
    return NextResponse.json(
      { error: "Agent not found" },
      { status: 404 }
    );
  }

  // Check for duplicate externalId
  if (metadata?.externalId) {
    const existing = await db.query.conversations.findFirst({
      where: and(
        eq(conversations.source, "import"),
        eq(conversations.metadata, { externalId: metadata.externalId } as never)
      ),
    });

    // Fallback: query all imports and check in JS since JSON equality in SQLite is unreliable
    if (!existing) {
      const imports = await db.query.conversations.findMany({
        where: eq(conversations.source, "import"),
        columns: { id: true, metadata: true },
      });
      const duplicate = imports.find((c) => {
        const meta = c.metadata as { externalId?: string } | null;
        return meta?.externalId === metadata.externalId;
      });
      if (duplicate) {
        return NextResponse.json(
          {
            error: "Duplicate externalId",
            existingConversationId: duplicate.id,
          },
          { status: 409 }
        );
      }
    } else {
      return NextResponse.json(
        {
          error: "Duplicate externalId",
          existingConversationId: existing.id,
        },
        { status: 409 }
      );
    }
  }

  // Create conversation
  const [conversation] = await db
    .insert(conversations)
    .values({
      source: "import",
      status: "completed",
      agentId,
      transcript,
      metadata: metadata ?? null,
      turnCount: transcript.length,
    })
    .returning();

  if (evaluate) {
    // Fire-and-forget evaluation
    runEvaluation(conversation.id, agent.systemPrompt, transcript).catch(
      (err) => console.error("Ingest evaluation failed:", err)
    );

    return NextResponse.json(
      { conversationId: conversation.id, status: "evaluating" },
      { status: 201 }
    );
  }

  return NextResponse.json(
    { conversationId: conversation.id, status: "stored" },
    { status: 201 }
  );
}

async function runEvaluation(
  conversationId: string,
  agentSystemPrompt: string,
  transcript: Array<{ role: "caller" | "agent"; content: string }>
) {
  // Fetch content metrics only (no voice metrics for imports)
  const allMetrics = await db.query.metrics.findMany({
    where: eq(metrics.category, "content"),
  });

  if (allMetrics.length === 0) return;

  const evalResult = await evaluateConversation({
    transcript,
    agentSystemPrompt,
    metrics: allMetrics.map((m) => ({
      name: m.name,
      rubric: m.rubric,
      scoreRange: m.scoreRange,
      category: m.category as "content" | "voice",
    })),
  });

  const [evaluation] = await db
    .insert(evaluations)
    .values({
      conversationId,
      status: "completed",
      overallScore: evalResult.overallScore,
      passFail: evalResult.passFail,
    })
    .returning();

  for (const score of evalResult.scores) {
    await db.insert(evaluationScores).values({
      evaluationId: evaluation.id,
      metricName: score.metricName,
      score: score.score,
      reasoning: score.reasoning,
      maxScore: score.maxScore,
    });
  }
}

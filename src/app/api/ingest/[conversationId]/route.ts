import { NextResponse } from "next/server";
import { db } from "@/db";
import { conversations } from "@/db/schema";
import { eq } from "drizzle-orm";
import { validateApiKey } from "@/lib/auth/api-key";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ conversationId: string }> }
) {
  if (!validateApiKey(request)) {
    return NextResponse.json(
      { error: "Unauthorized - Invalid or missing API key" },
      { status: 401 }
    );
  }

  const { conversationId } = await params;

  const conversation = await db.query.conversations.findFirst({
    where: eq(conversations.id, conversationId),
    with: {
      evaluations: {
        with: {
          scores: true,
        },
      },
    },
  });

  if (!conversation || conversation.source !== "import") {
    return NextResponse.json(
      { error: "Imported conversation not found" },
      { status: 404 }
    );
  }

  const evaluation = conversation.evaluations[0];
  const hasEvaluation = !!evaluation;

  let status: "completed" | "evaluating" | "failed";
  if (hasEvaluation && evaluation.status === "completed") {
    status = "completed";
  } else if (hasEvaluation && evaluation.status === "failed") {
    status = "failed";
  } else {
    status = "evaluating";
  }

  return NextResponse.json({
    id: conversation.id,
    status,
    evaluation: hasEvaluation
      ? {
          overallScore: evaluation.overallScore,
          passFail: evaluation.passFail,
          scores: evaluation.scores.map((s) => ({
            metricName: s.metricName,
            score: s.score,
            reasoning: s.reasoning,
          })),
        }
      : undefined,
  });
}

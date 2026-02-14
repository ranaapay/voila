import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { conversations, evaluations, evaluationScores, agents } from "@/db/schema";
import { eq } from "drizzle-orm";
import { evaluateConversation } from "@/lib/evaluation/engine";

/**
 * POST /api/conversations/[conversationId]/evaluate
 *
 * Evaluates a conversation using all configured metrics.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ conversationId: string }> }
) {
  try {
    const { conversationId } = await params;

    // Fetch conversation
    const conversation = await db.query.conversations.findFirst({
      where: eq(conversations.id, conversationId),
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 }
      );
    }

    // Fetch agent for system prompt
    if (!conversation.agentId) {
      return NextResponse.json(
        { error: "Conversation has no associated agent" },
        { status: 400 }
      );
    }

    const agent = await db.query.agents.findFirst({
      where: eq(agents.id, conversation.agentId),
    });

    if (!agent) {
      return NextResponse.json(
        { error: "Agent not found" },
        { status: 404 }
      );
    }

    // Fetch all metrics
    const allMetrics = await db.query.metrics.findMany();

    if (allMetrics.length === 0) {
      return NextResponse.json(
        { error: "No metrics configured. Run 'npm run db:seed' to create default metrics." },
        { status: 400 }
      );
    }

    // Parse transcript
    const transcript = conversation.transcript as Array<{ role: string; content: string }>;

    // Run evaluation
    const result = await evaluateConversation({
      transcript,
      agentSystemPrompt: agent.systemPrompt,
      metrics: allMetrics.map((m) => ({
        name: m.name,
        rubric: m.rubric,
        scoreRange: 10,
      })),
      passThreshold: 6,
    });

    // Save evaluation to database
    const [evaluation] = await db
      .insert(evaluations)
      .values({
        conversationId: conversation.id,
        overallScore: result.overallScore,
        passFail: result.passFail,
        tokensUsed: result.totalTokensUsed ?? 0,
        costCents: result.totalCostCents ?? 0,
      })
      .returning();

    // Save individual scores
    await db.insert(evaluationScores).values(
      result.scores.map((score) => ({
        evaluationId: evaluation.id,
        metricName: score.metricName,
        score: score.score,
        maxScore: score.maxScore,
        reasoning: score.reasoning,
      }))
    );

    // Return detailed results
    return NextResponse.json({
      success: true,
      evaluation: {
        id: evaluation.id,
        conversationId: conversation.id,
        overallScore: result.overallScore,
        passFail: result.passFail,
        totalTokensUsed: result.totalTokensUsed,
        totalCostCents: result.totalCostCents,
      },
      scores: result.scores.map((score) => ({
        metricName: score.metricName,
        score: score.score,
        maxScore: score.maxScore,
        reasoning: score.reasoning,
        normalizedScore: (score.score / score.maxScore) * 10,
      })),
    });
  } catch (error) {
    console.error("Evaluation error:", error);
    return NextResponse.json(
      {
        error: "Failed to evaluate conversation",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

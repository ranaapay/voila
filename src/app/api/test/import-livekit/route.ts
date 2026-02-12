import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { agents, conversations } from "@/db/schema";
import { parseLiveKitChatHistory } from "@/lib/audio/livekit-import";
import { eq } from "drizzle-orm";

/**
 * POST /api/test/import-livekit
 *
 * Test endpoint to import LiveKit chat history for evaluation.
 *
 * Body:
 * - chatHistory: LiveKit chat history JSON
 * - agentId: (optional) Agent ID to associate with conversation
 * - agentSystemPrompt: (optional) System prompt for evaluation context
 *
 * Returns created conversation with interruption metrics
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { chatHistory, agentId, agentSystemPrompt } = body;

    if (!chatHistory || !chatHistory.items) {
      return NextResponse.json(
        { error: "chatHistory with items array is required" },
        { status: 400 }
      );
    }

    // Parse LiveKit data
    const result = parseLiveKitChatHistory(chatHistory);

    // Find or create agent
    let targetAgentId = agentId;
    if (!targetAgentId) {
      // Create a test agent if none provided
      const [agent] = await db
        .insert(agents)
        .values({
          name: "LiveKit Test Agent",
          systemPrompt:
            agentSystemPrompt ||
            "You are a helpful voice assistant that helps with pizza orders.",
          model: "openai/gpt-4o-mini",
        })
        .returning();
      targetAgentId = agent.id;
    } else {
      // Verify agent exists
      const existingAgent = await db.query.agents.findFirst({
        where: eq(agents.id, agentId),
      });
      if (!existingAgent) {
        return NextResponse.json(
          { error: `Agent with id ${agentId} not found` },
          { status: 404 }
        );
      }
    }

    // Create conversation record
    const [conversation] = await db
      .insert(conversations)
      .values({
        source: "livekit",
        agentId: targetAgentId,
        transcript: result.transcript,
        audioFeatures: result.audioFeatures as any,
        turnCount: result.transcript.length,
        status: "completed",
        durationMs: Math.round(
          result.metadata.conversationDurationSeconds * 1000
        ),
      })
      .returning();

    return NextResponse.json({
      success: true,
      conversation: {
        id: conversation.id,
        agentId: conversation.agentId,
        turnCount: conversation.turnCount,
        durationMs: conversation.durationMs,
      },
      interruptions: {
        agentInterrupted: result.audioFeatures.agentInterruptedCount,
        callerInterrupted: result.audioFeatures.callerInterruptedCount,
        total: result.audioFeatures.totalInterruptions,
        agentInterruptionRate: `${(result.audioFeatures.agentInterruptionRate * 100).toFixed(1)}%`,
        overallRate: `${(result.audioFeatures.interruptionRate * 100).toFixed(1)}%`,
      },
      audioFeatures: result.audioFeatures,
      metadata: result.metadata,
      nextSteps: {
        evaluateUrl: `/api/conversations/${conversation.id}/evaluate`,
        viewUrl: `/conversations/${conversation.id}`,
      },
    });
  } catch (error) {
    console.error("LiveKit import error:", error);
    return NextResponse.json(
      {
        error: "Failed to import LiveKit conversation",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

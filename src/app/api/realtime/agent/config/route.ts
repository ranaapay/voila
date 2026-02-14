import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { agents, scenarios } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/realtime-voice";

/**
 * Get agent configuration for a LiveKit session.
 *
 * Called by the voila_agent worker when dispatched to a room.
 */
export async function GET(request: NextRequest) {
  try {
    const sessionId = request.nextUrl.searchParams.get("sessionId");

    if (!sessionId) {
      return NextResponse.json(
        { error: "sessionId query parameter required" },
        { status: 400 }
      );
    }

    const session = await getSession(sessionId);

    if (!session) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    if (!session.agentId) {
      return NextResponse.json(
        { error: "Session has no associated agent" },
        { status: 400 }
      );
    }

    const agent = await db.query.agents.findFirst({
      where: eq(agents.id, session.agentId),
    });

    if (!agent) {
      return NextResponse.json(
        { error: "Agent not found" },
        { status: 404 }
      );
    }

    // Fetch scenario context for STT
    let scenarioContext = "";
    if (session.scenarioId) {
      const scenario = await db.query.scenarios.findFirst({
        where: eq(scenarios.id, session.scenarioId),
      });
      if (scenario) {
        scenarioContext = `${scenario.goal || ""} ${scenario.initialMessage || ""}`.trim();
      }
    }

    return NextResponse.json({
      sessionId,
      agentId: agent.id,
      systemPrompt: agent.systemPrompt,
      model: agent.model,
      temperature: agent.temperature ?? 0.7,
      // Include room credentials for local agent to connect
      roomName: session.roomName,
      agentToken: session.agentToken,
      scenarioContext,
    });
  } catch (error) {
    console.error("Failed to get agent config:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to get agent config",
      },
      { status: 500 }
    );
  }
}

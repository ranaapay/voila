import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { scenarios } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSession, getCallerToken } from "@/lib/realtime-voice";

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

    if (!session.scenarioId) {
      return NextResponse.json(
        { error: "Session has no associated scenario" },
        { status: 400 }
      );
    }

    const scenario = await db.query.scenarios.findFirst({
      where: eq(scenarios.id, session.scenarioId),
    });

    if (!scenario) {
      return NextResponse.json(
        { error: "Scenario not found" },
        { status: 404 }
      );
    }

    // Generate caller token for the Python agent
    const callerToken = await getCallerToken(sessionId);

    return NextResponse.json({
      sessionId,
      roomName: session.roomName,
      callerToken,
      persona: scenario.personaDescription,
      goal: scenario.goal,
      successCriteria: scenario.successCriteria,
      initialMessage: scenario.initialMessage,
      maxTurns: scenario.maxTurns ?? 10,
    });
  } catch (error) {
    console.error("Failed to get scenario:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to get scenario",
      },
      { status: 500 }
    );
  }
}

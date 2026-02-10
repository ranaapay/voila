import { NextRequest, NextResponse } from "next/server";
import {
  getSession,
  getCallerToken,
  markSessionConnecting,
  setCallerAgentProcessId,
} from "@/lib/realtime-voice";
import { spawnCallerAgent } from "@/lib/realtime-voice/caller-agent-spawner";
import { db } from "@/db";
import { livekitSessions } from "@/db/schema/livekit-sessions";
import { eq } from "drizzle-orm";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;

    const session = await getSession(sessionId);

    if (!session) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    // Allow starting if pending, or if already connecting (agents already spawned)
    if (session.status !== "pending" && session.status !== "connecting") {
      return NextResponse.json(
        { error: `Cannot start session in ${session.status} status` },
        { status: 400 }
      );
    }

    // If already connecting with agents spawned, just return success
    if (session.status === "connecting" && session.callerAgentSpawned) {
      console.log(`[StartSession] Session already started for ${sessionId}`);
      return NextResponse.json({
        status: "connecting",
        callerAgentNodeId: session.callerAgentProcessId,
        callerAgentSpawned: session.callerAgentSpawned,
        callerAgentError: session.callerAgentError,
        startedAt: new Date().toISOString(),
      });
    }

    // Update status to connecting
    await markSessionConnecting(sessionId);

    // Check if caller agent is already spawned (should be spawned during createSession)
    if (session.callerAgentSpawned) {
      console.log(`[StartSession] Caller agent already spawned for session ${sessionId}`);
      return NextResponse.json({
        status: "connecting",
        callerAgentNodeId: session.callerAgentProcessId,
        callerAgentSpawned: session.callerAgentSpawned,
        callerAgentError: session.callerAgentError,
        startedAt: new Date().toISOString(),
      });
    }

    // Fallback: Spawn caller agent if not already spawned (legacy support)
    console.log(`[StartSession] Caller agent not spawned yet, spawning now for session ${sessionId}`);
    const callerToken = await getCallerToken(sessionId);

    const spawnResult = await spawnCallerAgent({
      sessionId,
      roomName: session.roomName,
      callerToken,
    });

    // Save spawn status to database
    await db
      .update(livekitSessions)
      .set({
        callerAgentProcessId: spawnResult.processId,
        callerAgentSpawned: spawnResult.spawned,
        callerAgentError: spawnResult.error,
      })
      .where(eq(livekitSessions.id, sessionId));

    return NextResponse.json({
      status: "connecting",
      callerAgentNodeId: spawnResult.processId,
      callerAgentSpawned: spawnResult.spawned,
      callerAgentError: spawnResult.error,
      startedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Failed to start session:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to start session",
      },
      { status: 500 }
    );
  }
}

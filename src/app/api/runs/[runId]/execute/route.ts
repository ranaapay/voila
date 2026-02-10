import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { testRuns, testRunScenarios } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createSession, type CreateSessionResult } from "@/lib/realtime-voice";
import { isLiveKitConfigured } from "@/lib/livekit";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  const { runId } = await params;

  // Get the run
  const run = await db.query.testRuns.findFirst({
    where: eq(testRuns.id, runId),
  });

  if (!run) {
    return NextResponse.json({ error: "Run not found" }, { status: 404 });
  }

  if (run.status !== "pending") {
    return NextResponse.json(
      { error: "Run already started" },
      { status: 400 }
    );
  }

  // Check LiveKit configuration
  if (!isLiveKitConfigured()) {
    return NextResponse.json(
      {
        error:
          "LiveKit is not configured. Set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET.",
      },
      { status: 503 }
    );
  }

  // Update status to running
  await db
    .update(testRuns)
    .set({ status: "running", updatedAt: new Date() })
    .where(eq(testRuns.id, runId));

  // Execute voice run (creates sessions)
  const sessions = await executeVoiceRun(runId, run.agentId);

  return NextResponse.json({
    status: "started",
    sessions: sessions.map((s) => ({
      sessionId: s.sessionId,
      roomName: s.roomName,
      agentConnectionUrl: s.agentConnectionUrl,
      agentToken: s.agentToken,
    })),
  });
}

/**
 * Execute a voice mode run by creating LiveKit sessions
 */
async function executeVoiceRun(
  runId: string,
  agentId: string
): Promise<CreateSessionResult[]> {
  // Get scenarios for this run
  const runScenarios = await db
    .select({
      scenarioId: testRunScenarios.scenarioId,
    })
    .from(testRunScenarios)
    .where(eq(testRunScenarios.testRunId, runId));

  const sessions: CreateSessionResult[] = [];

  for (const rs of runScenarios) {
    try {
      const session = await createSession({
        testRunId: runId,
        scenarioId: rs.scenarioId,
        agentId,
      });
      sessions.push(session);
    } catch (error) {
      console.error(
        `Failed to create voice session for scenario ${rs.scenarioId}:`,
        error
      );
    }
  }

  // Update run with total conversations count
  await db
    .update(testRuns)
    .set({
      totalConversations: sessions.length,
      updatedAt: new Date(),
    })
    .where(eq(testRuns.id, runId));

  return sessions;
}


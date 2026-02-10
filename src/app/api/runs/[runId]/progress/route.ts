import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { testRuns, livekitSessions } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  const { runId } = await params;

  const run = await db.query.testRuns.findFirst({
    where: eq(testRuns.id, runId),
    columns: {
      status: true,
      mode: true,
      completedConversations: true,
      totalConversations: true,
      aggregateScore: true,
      totalTokensUsed: true,
      totalCostCents: true,
    },
  });

  if (!run) {
    return NextResponse.json({ error: "Run not found" }, { status: 404 });
  }

  // For voice mode runs, include session details
  if (run.mode === "voice") {
    const sessions = await db.query.livekitSessions.findMany({
      where: eq(livekitSessions.testRunId, runId),
    });

    const completed = sessions.filter((s) => s.status === "ended").length;
    const failed = sessions.filter((s) => s.status === "failed").length;
    const active = sessions.filter((s) => s.status === "active").length;
    const pending = sessions.filter(
      (s) => s.status === "pending" || s.status === "connecting"
    ).length;

    return NextResponse.json({
      status: run.status,
      mode: "voice",
      totalConversations: sessions.length,
      completedConversations: completed,
      failedConversations: failed,
      activeConversations: active,
      pendingConversations: pending,
      aggregateScore: run.aggregateScore,
      totalTokensUsed: run.totalTokensUsed,
      totalCostCents: run.totalCostCents,
      sessions: sessions.map((s) => ({
        id: s.id,
        scenarioId: s.scenarioId,
        status: s.status,
        turnCount: s.turnCount,
        durationMs: s.durationMs,
        agentConnectionUrl: s.agentConnectionUrl,
        agentToken: s.agentToken,
        conversationId: s.conversationId,
        errorMessage: s.errorMessage,
        liveTranscript: s.liveTranscript || [],
      })),
    });
  }

  // Simulation mode - return standard progress
  return NextResponse.json({
    ...run,
    mode: "simulation",
  });
}

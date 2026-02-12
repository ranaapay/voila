import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getSession,
  appendTranscriptTurn,
  markSessionActive,
  endVoiceTest,
  checkMaxTurns,
} from "@/lib/realtime-voice";
import {
  startRoomCompositeAudioEgress,
  isEgressStorageConfigured,
} from "@/lib/livekit";
import { db } from "@/db";
import { scenarios, livekitSessions } from "@/db/schema";
import { eq } from "drizzle-orm";

const transcriptTurnSchema = z.object({
  sessionId: z.string().uuid(),
  role: z.enum(["caller", "agent"]),
  content: z.string(),
  isEndMarker: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = transcriptTurnSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: parsed.error.issues },
        { status: 400 }
      );
    }

    const { sessionId, role, content, isEndMarker } = parsed.data;

    const session = await getSession(sessionId);

    if (!session) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    if (session.status === "ended" || session.status === "failed") {
      return NextResponse.json(
        { error: `Session already ${session.status}` },
        { status: 400 }
      );
    }

    // If this is the first turn, mark session as active and start recording
    if (session.status === "connecting") {
      await markSessionActive(sessionId);

      // Start room composite egress for merged audio recording
      try {
        if (isEgressStorageConfigured()) {
          const result = await startRoomCompositeAudioEgress(
            session.roomName,
            sessionId
          );
          const existing = (session.egressIds as string[]) || [];
          await db
            .update(livekitSessions)
            .set({ egressIds: [...existing, result.egressId] })
            .where(eq(livekitSessions.id, sessionId));
          console.log(
            `[Transcript] Room composite egress started: ${result.egressId}`
          );
        }
      } catch (egressError) {
        // Non-fatal — recording is additive
        console.warn(
          "[Transcript] Failed to start composite egress:",
          egressError
        );
      }
    }

    // Append the turn to transcript
    await appendTranscriptTurn(sessionId, { role, content });

    // Check if conversation should end
    let shouldEnd = false;
    let endReason = "";

    if (isEndMarker) {
      shouldEnd = true;
      endReason = "end_marker";
    } else {
      // Fetch scenario to get the actual max turns value
      let maxTurns = 10; // Default
      if (session.scenarioId) {
        const scenario = await db.query.scenarios.findFirst({
          where: eq(scenarios.id, session.scenarioId),
        });
        maxTurns = scenario?.maxTurns ?? 10;
      }

      if (await checkMaxTurns(sessionId, maxTurns)) {
        shouldEnd = true;
        endReason = "max_turns";
      }
    }

    if (shouldEnd) {
      const result = await endVoiceTest(sessionId, {
        stopReason: endReason,
        triggerEvaluation: true,
      });

      return NextResponse.json({
        status: "ended",
        conversationId: result.conversationId,
        endReason,
      });
    }

    return NextResponse.json({
      status: "active",
      turnCount: session.turnCount + 1,
    });
  } catch (error) {
    console.error("Failed to append transcript turn:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to append transcript turn",
      },
      { status: 500 }
    );
  }
}

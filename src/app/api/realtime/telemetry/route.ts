import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { voiceTelemetry } from "@/db/schema";
import type { TurnTelemetry, SessionTelemetry } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      sessionId,
      turnTelemetry: turnData,
      sessionTelemetry: sessionData,
      agentId,
      agentSessionStart,
    } = body as {
      sessionId?: string;
      turnTelemetry?: TurnTelemetry;
      sessionTelemetry?: SessionTelemetry;
      agentId?: string;
      agentSessionStart?: number;
    };

    // Debug logging
    console.log("[Telemetry] Received:", {
      sessionId,
      agentId,
      agentSessionStart,
      hasTurnData: !!turnData,
      turnIndex: turnData?.turnIndex,
      speaker: turnData?.speaker,
    });

    if (!sessionId) {
      return NextResponse.json(
        { error: "sessionId is required" },
        { status: 400 }
      );
    }

    // Find existing record for this session
    const existing = await db.query.voiceTelemetry.findFirst({
      where: eq(voiceTelemetry.sessionId, sessionId),
    });

    if (!existing) {
      // First agent to report - use their session_start as true zero
      const [record] = await db
        .insert(voiceTelemetry)
        .values({
          sessionId,
          turnTelemetry: turnData ? [turnData] : [],
          sessionTelemetry: sessionData ?? null,
          sessionStartReference: agentSessionStart ?? null,  // Store true session start (wall-clock time)
          sessionStartAgent: agentId ?? null,                 // Which agent reported first
        })
        .returning({ id: voiceTelemetry.id });

      return NextResponse.json({ success: true, id: record.id });
    }

    // Determine session start reference (use earliest session_start as zero point)
    let sessionZero = existing.sessionStartReference as number | null;

    // If we have a new agentSessionStart, check if it's earlier than current reference
    if (agentSessionStart) {
      if (!sessionZero || agentSessionStart < sessionZero) {
        // This agent started earlier - it should be the new reference
        console.log("[Telemetry] Updating session start reference to earlier agent:", {
          oldReference: sessionZero,
          newReference: agentSessionStart,
          agentId,
        });
        sessionZero = agentSessionStart;
      }
    }

    // Normalize timestamps to session zero
    let normalizedTurn = turnData;

    if (turnData && agentSessionStart && sessionZero) {
      const timeOffset = (agentSessionStart - sessionZero) * 1000;  // Convert to ms

      // Adjust all timestamps by the offset
      normalizedTurn = {
        ...turnData,
        vadStartMs: turnData.vadStartMs + timeOffset,
        vadEndMs: turnData.vadEndMs + timeOffset,
        sttStartMs: turnData.sttStartMs + timeOffset,
        sttEndMs: turnData.sttEndMs + timeOffset,
        llmStartMs: turnData.llmStartMs + timeOffset,
        llmFirstTokenMs: turnData.llmFirstTokenMs + timeOffset,
        llmEndMs: turnData.llmEndMs + timeOffset,
        ttsStartMs: turnData.ttsStartMs + timeOffset,
        ttsFirstChunkMs: turnData.ttsFirstChunkMs + timeOffset,
        ttsEndMs: turnData.ttsEndMs + timeOffset,
        playbackStartMs: turnData.playbackStartMs + timeOffset,
        playbackEndMs: turnData.playbackEndMs + timeOffset,
      };
    }

    // Update existing record
    let existingTurns = (existing.turnTelemetry as TurnTelemetry[]) ?? [];

    // If session zero changed to an earlier time, re-normalize ALL existing turns
    if (sessionZero && sessionZero !== existing.sessionStartReference && existing.sessionStartReference) {
      const oldZero = existing.sessionStartReference as number;
      const offsetChange = (oldZero - sessionZero) * 1000;  // How much earlier the new zero is

      console.log("[Telemetry] Re-normalizing all existing turns with new session start:", {
        oldZero,
        newZero: sessionZero,
        offsetChange,
      });

      existingTurns = existingTurns.map((turn) => ({
        ...turn,
        vadStartMs: turn.vadStartMs + offsetChange,
        vadEndMs: turn.vadEndMs + offsetChange,
        sttStartMs: turn.sttStartMs + offsetChange,
        sttEndMs: turn.sttEndMs + offsetChange,
        llmStartMs: turn.llmStartMs + offsetChange,
        llmFirstTokenMs: turn.llmFirstTokenMs + offsetChange,
        llmEndMs: turn.llmEndMs + offsetChange,
        ttsStartMs: turn.ttsStartMs + offsetChange,
        ttsFirstChunkMs: turn.ttsFirstChunkMs + offsetChange,
        ttsEndMs: turn.ttsEndMs + offsetChange,
        playbackStartMs: turn.playbackStartMs + offsetChange,
        playbackEndMs: turn.playbackEndMs + offsetChange,
      }));
    }

    const updatedTurns = normalizedTurn
      ? [...existingTurns, normalizedTurn]
      : existingTurns;

    const updateFields: Record<string, any> = {
      turnTelemetry: updatedTurns,
      updatedAt: new Date(),
    };

    if (sessionData !== undefined) {
      updateFields.sessionTelemetry = sessionData;
    }

    // Update session start reference if we found an earlier one
    if (sessionZero && sessionZero !== existing.sessionStartReference) {
      updateFields.sessionStartReference = sessionZero;
      updateFields.sessionStartAgent = agentId;
    }

    const [record] = await db
      .update(voiceTelemetry)
      .set(updateFields)
      .where(eq(voiceTelemetry.id, existing.id))
      .returning({ id: voiceTelemetry.id });

    return NextResponse.json({ success: true, id: record.id });
  } catch (error) {
    console.error("Failed to save telemetry:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to save telemetry",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const sessionId = request.nextUrl.searchParams.get("sessionId");

    if (!sessionId) {
      return NextResponse.json(
        { error: "sessionId query parameter is required" },
        { status: 400 }
      );
    }

    const record = await db.query.voiceTelemetry.findFirst({
      where: eq(voiceTelemetry.sessionId, sessionId),
    });

    if (!record) {
      return NextResponse.json(
        { error: "Telemetry not found for this session" },
        { status: 404 }
      );
    }

    return NextResponse.json(record);
  } catch (error) {
    console.error("Failed to fetch telemetry:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch telemetry",
      },
      { status: 500 }
    );
  }
}

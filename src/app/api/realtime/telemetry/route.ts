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

    // Subsequent agent - normalize timestamps to session zero
    let normalizedTurn = turnData;

    if (turnData && agentSessionStart && existing.sessionStartReference) {
      const sessionZero = existing.sessionStartReference as number;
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
    const existingTurns = (existing.turnTelemetry as TurnTelemetry[]) ?? [];
    const updatedTurns = normalizedTurn
      ? [...existingTurns, normalizedTurn]
      : existingTurns;

    const [record] = await db
      .update(voiceTelemetry)
      .set({
        turnTelemetry: updatedTurns,
        ...(sessionData !== undefined && { sessionTelemetry: sessionData }),
        updatedAt: new Date(),
      })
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

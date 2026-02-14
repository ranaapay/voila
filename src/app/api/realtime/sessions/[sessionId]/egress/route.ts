import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { livekitSessions } from "@/db/schema/livekit-sessions";
import { eq } from "drizzle-orm";
import { TrackType } from "@livekit/protocol";
import {
  getParticipants,
  startTrackEgress,
  stopEgress,
  buildEgressWebsocketUrl,
} from "@/lib/livekit";
import { getSession } from "@/lib/realtime-voice";

/**
 * POST /api/realtime/sessions/[sessionId]/egress
 *
 * Start track egress for all audio tracks in the session's room.
 * Streams raw PCM audio to the configured WebSocket server.
 *
 * Query params:
 * - websocketUrl: Override the default EGRESS_WEBSOCKET_URL
 * - trackPrefix: Only egress tracks from participants matching prefix (e.g., "agent-" or "caller-")
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;
    const { searchParams } = new URL(request.url);

    const websocketUrl =
      searchParams.get("websocketUrl") || process.env.EGRESS_WEBSOCKET_URL;
    const trackPrefix = searchParams.get("trackPrefix");

    if (!websocketUrl) {
      return NextResponse.json(
        {
          error:
            "websocketUrl query param or EGRESS_WEBSOCKET_URL env var required",
        },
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

    if (!["connecting", "active"].includes(session.status)) {
      return NextResponse.json(
        { error: `Cannot start egress for session in ${session.status} status` },
        { status: 400 }
      );
    }

    // Get participants and their tracks
    const participants = await getParticipants(session.roomName);

    const egressResults: Array<{
      participantIdentity: string;
      trackId: string;
      egressId: string;
    }> = [];

    for (const participant of participants) {
      // Filter by prefix if specified
      if (trackPrefix && !participant.identity.startsWith(trackPrefix)) {
        continue;
      }

      // Get audio tracks
      for (const track of participant.tracks) {
        // Only egress audio tracks
        if (track.type !== TrackType.AUDIO) {
          continue;
        }

        // Skip if track is not published
        if (!track.sid) {
          continue;
        }

        // Build WebSocket URL with identification params
        const wsUrl = buildEgressWebsocketUrl(websocketUrl, {
          roomName: session.roomName,
          trackId: track.sid,
          participantIdentity: participant.identity,
          sessionId,
        });

        // Start egress for this track
        const result = await startTrackEgress(
          session.roomName,
          track.sid,
          wsUrl
        );

        egressResults.push({
          participantIdentity: participant.identity,
          trackId: track.sid,
          egressId: result.egressId,
        });
      }
    }

    // Store egress IDs in the session
    const existingEgressIds = (session.egressIds as string[]) || [];
    const newEgressIds = egressResults.map((r) => r.egressId);
    const allEgressIds = [...existingEgressIds, ...newEgressIds];

    await db
      .update(livekitSessions)
      .set({ egressIds: allEgressIds })
      .where(eq(livekitSessions.id, sessionId));

    return NextResponse.json({
      success: true,
      sessionId,
      roomName: session.roomName,
      egresses: egressResults,
      totalEgresses: allEgressIds.length,
    });
  } catch (error) {
    console.error("[Egress API] Error starting session egress:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to start egress",
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/realtime/sessions/[sessionId]/egress
 *
 * Stop all egresses for a session
 */
export async function DELETE(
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

    const egressIds = (session.egressIds as string[]) || [];
    const stoppedIds: string[] = [];
    const errors: Array<{ egressId: string; error: string }> = [];

    for (const egressId of egressIds) {
      try {
        await stopEgress(egressId);
        stoppedIds.push(egressId);
      } catch (error) {
        errors.push({
          egressId,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    // Clear egress IDs from session
    await db
      .update(livekitSessions)
      .set({ egressIds: [] })
      .where(eq(livekitSessions.id, sessionId));

    return NextResponse.json({
      success: true,
      sessionId,
      stopped: stoppedIds,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error("[Egress API] Error stopping session egress:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to stop egress",
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/realtime/sessions/[sessionId]/egress
 *
 * Get egress status for a session
 */
export async function GET(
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

    return NextResponse.json({
      sessionId,
      roomName: session.roomName,
      egressIds: (session.egressIds as string[]) || [],
      sessionStatus: session.status,
    });
  } catch (error) {
    console.error("[Egress API] Error getting session egress:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to get egress",
      },
      { status: 500 }
    );
  }
}

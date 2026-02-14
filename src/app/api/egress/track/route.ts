import { NextRequest, NextResponse } from "next/server";
import {
  startTrackEgress,
  stopEgress,
  listEgresses,
  buildEgressWebsocketUrl,
} from "@/lib/livekit";

/**
 * POST /api/egress/track - Start streaming an audio track to a WebSocket server
 *
 * Body:
 * {
 *   "roomName": "voila-test-xxx",
 *   "trackId": "TR_xxxxx",
 *   "websocketUrl": "wss://your-server.com/egress",
 *   "participantIdentity": "optional-participant-id",
 *   "sessionId": "optional-session-id"
 * }
 *
 * If websocketUrl is not provided, defaults to EGRESS_WEBSOCKET_URL env var.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { roomName, trackId, participantIdentity, sessionId } = body;
    let { websocketUrl } = body;

    if (!roomName || !trackId) {
      return NextResponse.json(
        { error: "roomName and trackId are required" },
        { status: 400 }
      );
    }

    // Use env var as fallback
    if (!websocketUrl) {
      websocketUrl = process.env.EGRESS_WEBSOCKET_URL;
    }

    if (!websocketUrl) {
      return NextResponse.json(
        {
          error:
            "websocketUrl is required or set EGRESS_WEBSOCKET_URL env var",
        },
        { status: 400 }
      );
    }

    // Build URL with query params for track identification
    const fullWebsocketUrl = buildEgressWebsocketUrl(websocketUrl, {
      roomName,
      trackId,
      participantIdentity,
      sessionId,
    });

    const result = await startTrackEgress(roomName, trackId, fullWebsocketUrl);

    return NextResponse.json({
      success: true,
      egress: result,
    });
  } catch (error) {
    console.error("[API] Error starting track egress:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to start egress",
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/egress/track - Stop an active egress
 *
 * Query params:
 * - egressId: The egress ID to stop
 */
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const egressId = searchParams.get("egressId");

    if (!egressId) {
      return NextResponse.json(
        { error: "egressId query parameter is required" },
        { status: 400 }
      );
    }

    await stopEgress(egressId);

    return NextResponse.json({
      success: true,
      message: `Egress ${egressId} stopped`,
    });
  } catch (error) {
    console.error("[API] Error stopping egress:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to stop egress",
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/egress/track - List active egresses
 *
 * Query params:
 * - roomName: Optional room name to filter by
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const roomName = searchParams.get("roomName") || undefined;

    const egresses = await listEgresses(roomName);

    return NextResponse.json({
      success: true,
      egresses: egresses.map((e) => ({
        egressId: e.egressId,
        roomName: e.roomName,
        status: e.status,
        startedAt: e.startedAt,
      })),
    });
  } catch (error) {
    console.error("[API] Error listing egresses:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to list egresses",
      },
      { status: 500 }
    );
  }
}

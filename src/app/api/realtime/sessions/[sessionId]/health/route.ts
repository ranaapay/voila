import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/realtime-voice";
import { getParticipants } from "@/lib/livekit/room-manager";
import { PARTICIPANT_PREFIX } from "@/lib/livekit/types";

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

    if (!session.roomName) {
      return NextResponse.json(
        { error: "Session has no room name" },
        { status: 400 }
      );
    }

    // Get participants from LiveKit room
    let participants;
    try {
      participants = await getParticipants(session.roomName);
    } catch (error) {
      // Room might not exist yet or already deleted
      console.error(`[Health] Failed to get participants for room ${session.roomName}:`, error);
      return NextResponse.json({
        sessionId,
        roomName: session.roomName,
        userAgentConnected: false,
        callerAgentConnected: false,
        bothReady: false,
        error: "Failed to query room participants",
      });
    }

    // Check if user's agent (dispatched agent) is connected
    const userAgent = participants.find((p) =>
      p.identity.startsWith(PARTICIPANT_PREFIX.AGENT)
    );

    // Check if caller agent is connected
    const callerAgent = participants.find((p) =>
      p.identity.startsWith(PARTICIPANT_PREFIX.CALLER)
    );

    const userAgentConnected = !!userAgent;
    const callerAgentConnected = !!callerAgent;
    const bothReady = userAgentConnected && callerAgentConnected;

    return NextResponse.json({
      sessionId,
      roomName: session.roomName,
      userAgentConnected,
      callerAgentConnected,
      bothReady,
      participants: {
        userAgent: userAgent
          ? {
              identity: userAgent.identity,
              state: userAgent.state,
            }
          : null,
        callerAgent: callerAgent
          ? {
              identity: callerAgent.identity,
              state: callerAgent.state,
            }
          : null,
      },
    });
  } catch (error) {
    console.error("Failed to check session health:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to check session health",
      },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getSession, stopVoiceTest } from "@/lib/realtime-voice";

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

    if (session.status === "ended" || session.status === "failed") {
      return NextResponse.json(
        { error: `Session already ${session.status}` },
        { status: 400 }
      );
    }

    const result = await stopVoiceTest(sessionId);

    return NextResponse.json({
      status: "ended",
      conversationId: result.conversationId,
      endedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Failed to stop session:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to stop session",
      },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { startVoiceTest } from "@/lib/realtime-voice";
import { isLiveKitConfigured } from "@/lib/livekit";

const createSessionSchema = z.object({
  testRunId: z.string().uuid(),
  scenarioId: z.string().uuid(),
  agentId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  try {
    // Check if LiveKit is configured
    if (!isLiveKitConfigured()) {
      return NextResponse.json(
        {
          error:
            "LiveKit is not configured. Set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET.",
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const parsed = createSessionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: parsed.error.issues },
        { status: 400 }
      );
    }

    const result = await startVoiceTest(parsed.data);

    return NextResponse.json({
      sessionId: result.sessionId,
      roomName: result.roomName,
      agentConnectionUrl: result.agentConnectionUrl,
      agentToken: result.agentToken,
      status: "pending",
      dispatch: result.dispatch,
    });
  } catch (error) {
    console.error("Failed to create session:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to create session",
      },
      { status: 500 }
    );
  }
}

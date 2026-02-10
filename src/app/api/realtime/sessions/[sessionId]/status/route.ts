import { NextRequest, NextResponse } from "next/server";
import { getSessionStatus } from "@/lib/realtime-voice";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;

    const status = await getSessionStatus(sessionId);

    if (!status) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(status);
  } catch (error) {
    console.error("Failed to get session status:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to get session status",
      },
      { status: 500 }
    );
  }
}

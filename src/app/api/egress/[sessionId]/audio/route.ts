import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { livekitSessions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { isR2Configured, getPresignedUrl, extractR2Key } from "@/lib/audio/r2-client";

/**
 * GET /api/egress/[sessionId]/audio
 * Redirects to a pre-signed R2 URL for the egress recording.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { sessionId } = await params;

  if (!isR2Configured()) {
    return NextResponse.json(
      { error: "R2 storage is not configured" },
      { status: 503 }
    );
  }

  const session = await db.query.livekitSessions.findFirst({
    where: eq(livekitSessions.id, sessionId),
  });

  if (!session) {
    return NextResponse.json(
      { error: "Session not found" },
      { status: 404 }
    );
  }

  if (!session.recordingUrl) {
    return NextResponse.json(
      { error: "No egress recording available for this session" },
      { status: 404 }
    );
  }

  const r2Key = extractR2Key(session.recordingUrl);
  const presignedUrl = await getPresignedUrl(r2Key);

  return NextResponse.redirect(presignedUrl);
}

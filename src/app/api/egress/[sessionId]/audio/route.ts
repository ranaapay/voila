import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { livekitSessions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { isR2Configured, getPresignedUrl, extractR2Key } from "@/lib/audio/r2-client";

/**
 * GET /api/egress/[sessionId]/audio
 * Proxies the egress recording audio to avoid CORS issues with WaveSurfer.
 * Resolves the audio URL (public or pre-signed R2) and streams it through.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { sessionId } = await params;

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

  // Resolve the audio URL
  let audioUrl: string;

  if (session.recordingUrl.startsWith("http://") || session.recordingUrl.startsWith("https://")) {
    audioUrl = session.recordingUrl;
  } else {
    // Bare R2 key — generate a pre-signed URL
    if (!isR2Configured()) {
      return NextResponse.json(
        { error: "R2 storage is not configured" },
        { status: 503 }
      );
    }
    const r2Key = extractR2Key(session.recordingUrl);
    audioUrl = await getPresignedUrl(r2Key);
  }

  // Proxy the audio through to avoid CORS issues with WaveSurfer
  const upstream = await fetch(audioUrl);

  if (!upstream.ok) {
    return NextResponse.json(
      { error: `Failed to fetch recording: ${upstream.status}` },
      { status: 502 }
    );
  }

  const contentType = upstream.headers.get("Content-Type") || "audio/ogg";
  const contentLength = upstream.headers.get("Content-Length");

  const headers: Record<string, string> = {
    "Content-Type": contentType,
    "Cache-Control": "public, max-age=3600",
  };

  if (contentLength) {
    headers["Content-Length"] = contentLength;
  }

  return new NextResponse(upstream.body, { headers });
}

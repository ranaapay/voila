import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { audioUploads, conversations } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const upload = await db.query.audioUploads.findFirst({
    where: eq(audioUploads.id, id),
  });

  if (!upload) {
    return NextResponse.json(
      { error: "Upload not found" },
      { status: 404 }
    );
  }

  // Find linked conversation
  const conversation = await db.query.conversations.findFirst({
    where: eq(conversations.audioUploadId, id),
  });

  return NextResponse.json({
    status: upload.status,
    conversationId: conversation?.id ?? null,
    errorMessage: upload.errorMessage ?? null,
  });
}

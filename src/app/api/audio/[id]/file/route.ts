import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { audioUploads } from "@/db/schema";
import { eq } from "drizzle-orm";
import fs from "fs";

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

  if (!fs.existsSync(upload.filePath)) {
    return NextResponse.json(
      { error: "File not found on disk" },
      { status: 404 }
    );
  }

  const buffer = fs.readFileSync(upload.filePath);

  return new NextResponse(buffer, {
    headers: {
      "Content-Type": upload.mimeType,
      "Content-Length": String(buffer.length),
      "Content-Disposition": `inline; filename="${upload.fileName}"`,
    },
  });
}

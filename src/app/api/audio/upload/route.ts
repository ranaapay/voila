import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { audioUploads } from "@/db/schema";
import { saveUploadedFile } from "@/lib/audio/file-handler";

const ALLOWED_EXTENSIONS = new Set(["wav", "mp3", "m4a", "webm", "ogg"]);
const ALLOWED_MIMETYPES = new Set([
  "audio/wav",
  "audio/x-wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/m4a",
  "audio/webm",
  "audio/ogg",
]);

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("audio") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "No audio file provided" },
        { status: 400 }
      );
    }

    // Validate file type
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ALLOWED_EXTENSIONS.has(ext) && !ALLOWED_MIMETYPES.has(file.type)) {
      return NextResponse.json(
        {
          error: `Invalid file type. Accepted formats: ${[...ALLOWED_EXTENSIONS].join(", ")}`,
        },
        { status: 400 }
      );
    }

    const { filePath, fileName, fileSize } = await saveUploadedFile(file);

    const [upload] = await db
      .insert(audioUploads)
      .values({
        filePath,
        fileName,
        fileSize,
        mimeType: file.type || `audio/${ext}`,
        status: "pending",
      })
      .returning();

    return NextResponse.json({ uploadId: upload.id });
  } catch (error) {
    console.error("Audio upload failed:", error);
    return NextResponse.json(
      {
        error: `Upload failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      },
      { status: 500 }
    );
  }
}

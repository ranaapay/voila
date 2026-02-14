import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { audioUploads } from "@/db/schema";
import { eq } from "drizzle-orm";
import { transcribeAudio } from "@/lib/audio/deepgram";
import {
  analyzeSpeakers,
  suggestSpeakerMapping,
  convertToTranscript,
} from "@/lib/audio/speaker-mapping";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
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

    // Transcribe audio via Deepgram
    const deepgramResult = await transcribeAudio(upload.filePath);

    // Store Deepgram result and duration
    await db
      .update(audioUploads)
      .set({
        deepgramResult: deepgramResult,
        durationMs: Math.round(deepgramResult.durationSeconds * 1000),
      })
      .where(eq(audioUploads.id, id));

    // Analyze speakers
    const speakers = analyzeSpeakers(deepgramResult);
    const suggestedMapping = suggestSpeakerMapping(speakers);
    const fullTranscript = convertToTranscript(
      deepgramResult,
      suggestedMapping
    );

    // Return first 5 turns as preview
    const transcriptPreview = fullTranscript.slice(0, 5);

    return NextResponse.json({
      speakers,
      suggestedMapping,
      transcriptPreview,
    });
  } catch (error) {
    console.error("Speaker analysis failed:", error);
    return NextResponse.json(
      {
        error: `Speaker analysis failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      },
      { status: 500 }
    );
  }
}

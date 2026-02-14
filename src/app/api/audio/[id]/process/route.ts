import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  audioUploads,
  conversations,
  evaluations,
  evaluationScores,
} from "@/db/schema";
import type { DeepgramResult } from "@/db/schema";
import { eq } from "drizzle-orm";
import { transcribeAudio } from "@/lib/audio/deepgram";
import { extractAudioFeatures } from "@/lib/audio/features";
import { convertToTranscript } from "@/lib/audio/speaker-mapping";
import { evaluateConversation } from "@/lib/evaluation/engine";

export async function POST(
  request: NextRequest,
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

  const body = await request.json();
  const { speakerMapping, agentSystemPrompt } = body as {
    speakerMapping: { caller: number; agent: number };
    agentSystemPrompt: string;
  };

  // Fire and forget the processing pipeline
  processAudio(id, upload.filePath, speakerMapping, agentSystemPrompt, upload.deepgramResult as DeepgramResult | null).catch(
    async (err) => {
      console.error("Audio processing failed:", err);
      await db
        .update(audioUploads)
        .set({
          status: "failed",
          errorMessage:
            err instanceof Error ? err.message : "Unknown error",
        })
        .where(eq(audioUploads.id, id));
    }
  );

  return NextResponse.json({ success: true });
}

async function processAudio(
  uploadId: string,
  filePath: string,
  speakerMapping: { caller: number; agent: number },
  agentSystemPrompt: string,
  storedResult: DeepgramResult | null
) {
  // Set status to processing
  await db
    .update(audioUploads)
    .set({ status: "processing" })
    .where(eq(audioUploads.id, uploadId));

  // Use stored Deepgram result or re-transcribe
  const deepgramResult = storedResult ?? (await transcribeAudio(filePath));

  // Extract audio features
  const features = extractAudioFeatures(deepgramResult, speakerMapping);

  // Convert to transcript format
  const transcript = convertToTranscript(deepgramResult, speakerMapping);

  // Create conversation record
  const [conversation] = await db
    .insert(conversations)
    .values({
      status: "completed",
      source: "upload",
      audioUploadId: uploadId,
      audioFeatures: features,
      transcript: transcript,
      turnCount: transcript.length,
    })
    .returning();

  // Fetch all metrics
  const allMetrics = await db.query.metrics.findMany();

  // Run evaluation (content + voice)
  const evalResult = await evaluateConversation({
    transcript: transcript,
    agentSystemPrompt,
    scenario: {
      personaDescription: "Uploaded audio conversation",
      goal: "Evaluate uploaded conversation quality",
      successCriteria: null,
    },
    metrics: allMetrics.map((m) => ({
      name: m.name,
      rubric: m.rubric,
      scoreRange: m.scoreRange,
      category: m.category as "content" | "voice",
    })),
    audioFeatures: features,
  });

  // Save evaluation
  const [evaluation] = await db
    .insert(evaluations)
    .values({
      conversationId: conversation.id,
      status: "completed",
      overallScore: evalResult.overallScore,
      passFail: evalResult.passFail,
    })
    .returning();

  // Save individual metric scores
  for (const score of evalResult.scores) {
    await db.insert(evaluationScores).values({
      evaluationId: evaluation.id,
      metricName: score.metricName,
      score: score.score,
      reasoning: score.reasoning,
      maxScore: score.maxScore,
    });
  }

  // Mark upload as completed
  await db
    .update(audioUploads)
    .set({ status: "completed" })
    .where(eq(audioUploads.id, uploadId));
}

import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  evaluationScores,
  evaluations,
  conversations,
  audioUploads,
  experimentRuns,
  experiments,
  testRunScenarios,
  testRuns,
  scenarios,
  agents,
} from "@/db/schema";
import { deleteUploadedFile } from "@/lib/audio/file-handler";

export async function POST() {
  if (process.env.NEXT_PUBLIC_SHOW_TEST_FAB !== "true") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Delete uploaded audio files from filesystem before DB reset
  const uploads = await db
    .select({ filePath: audioUploads.filePath })
    .from(audioUploads);

  for (const upload of uploads) {
    if (upload.filePath) {
      deleteUploadedFile(upload.filePath);
    }
  }

  await db.delete(evaluationScores);
  await db.delete(evaluations);
  await db.delete(conversations);
  await db.delete(audioUploads);
  await db.delete(experimentRuns);
  await db.delete(experiments);
  await db.delete(testRunScenarios);
  await db.delete(testRuns);
  await db.delete(scenarios);
  await db.delete(agents);

  return NextResponse.json({ success: true });
}

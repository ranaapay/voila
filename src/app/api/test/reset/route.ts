import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  evaluationScores,
  evaluations,
  conversations,
  testRunScenarios,
  testRuns,
  scenarios,
  agents,
} from "@/db/schema";

export async function POST() {
  if (process.env.NEXT_PUBLIC_SHOW_TEST_FAB !== "true") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await db.delete(evaluationScores);
  await db.delete(evaluations);
  await db.delete(conversations);
  await db.delete(testRunScenarios);
  await db.delete(testRuns);
  await db.delete(scenarios);
  await db.delete(agents);

  return NextResponse.json({ success: true });
}

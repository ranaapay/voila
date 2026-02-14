import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { testRuns } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  const { runId } = await params;

  const run = await db.query.testRuns.findFirst({
    where: eq(testRuns.id, runId),
    columns: {
      status: true,
      completedConversations: true,
      totalConversations: true,
      aggregateScore: true,
      totalTokensUsed: true,
      totalCostCents: true,
    },
  });

  if (!run) {
    return NextResponse.json({ error: "Run not found" }, { status: 404 });
  }

  return NextResponse.json(run);
}

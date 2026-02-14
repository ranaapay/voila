import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { scenarios } from "@/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await params;

  const agentScenarios = await db
    .select({
      id: scenarios.id,
      name: scenarios.name,
      description: scenarios.description,
      goal: scenarios.goal,
      maxTurns: scenarios.maxTurns,
      tags: scenarios.tags,
    })
    .from(scenarios)
    .where(eq(scenarios.agentId, agentId))
    .orderBy(desc(scenarios.createdAt));

  return NextResponse.json({ scenarios: agentScenarios });
}

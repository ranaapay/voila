export const dynamic = "force-dynamic";

import Link from "next/link";
import { db } from "@/db";
import { agents, testRuns, evaluations } from "@/db/schema";
import { count, avg, eq, desc } from "drizzle-orm";
import { Bot, Play, BarChart3, CheckCircle, Plus } from "lucide-react";
import { getRunLedStatus } from "@/lib/utils";
import { GlassCard } from "@/components/hardware/glass-card";
import { LcdPanel } from "@/components/hardware/lcd-panel";
import { LcdStrip } from "@/components/hardware/lcd-strip";
import { LedIndicator } from "@/components/hardware/led-indicator";
import { RackModule, RackModuleHeader, RackModuleFooter } from "@/components/hardware/rack-module";
import { HardwareButton } from "@/components/hardware/hardware-button";
import { SectionHeading } from "@/components/hardware/section-heading";

async function getDashboardData() {
  const [agentCount] = await db
    .select({ count: count() })
    .from(agents);

  const [runCount] = await db
    .select({ count: count() })
    .from(testRuns);

  const [avgScore] = await db
    .select({ avg: avg(testRuns.aggregateScore) })
    .from(testRuns)
    .where(eq(testRuns.status, "completed"));

  const allEvals = await db
    .select({ passFail: evaluations.passFail })
    .from(evaluations)
    .where(eq(evaluations.status, "completed"));

  const totalEvals = allEvals.length;
  const passedEvals = allEvals.filter((e) => e.passFail === true).length;
  const passRate = totalEvals > 0 ? Math.round((passedEvals / totalEvals) * 100) : null;

  const recentRuns = await db
    .select({
      id: testRuns.id,
      name: testRuns.name,
      status: testRuns.status,
      agentName: agents.name,
      aggregateScore: testRuns.aggregateScore,
      totalConversations: testRuns.totalConversations,
      completedConversations: testRuns.completedConversations,
      createdAt: testRuns.createdAt,
    })
    .from(testRuns)
    .leftJoin(agents, eq(testRuns.agentId, agents.id))
    .orderBy(desc(testRuns.createdAt))
    .limit(10);

  return {
    agentCount: agentCount.count,
    runCount: runCount.count,
    avgScore: avgScore.avg ? Number(avgScore.avg) : null,
    passRate,
    recentRuns,
  };
}

function formatDate(date: Date) {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function scoreColor(score: number) {
  if (score >= 7) return "text-green-500";
  if (score >= 4) return "text-yellow-500";
  return "text-hw-red";
}

export default async function DashboardPage() {
  const data = await getDashboardData();
  const isEmpty = data.agentCount === 0 && data.runCount === 0;

  if (isEmpty) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="mb-8">
          <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0] mb-3">
            Welcome to Voila
          </h1>
          <p className="text-[#666] max-w-md">
            AI agent testing platform. Create your first agent to start running evaluations.
          </p>
        </div>
        <HardwareButton href="/agents/new">
          <Plus className="h-4 w-4" />
          Create Your First Agent
        </HardwareButton>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">Dashboard</h1>
        <p className="mt-2 text-[#666]">
          Overview of your agent testing activity.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <GlassCard>
          <div className="flex items-center justify-between mb-4">
            <span className="hw-card-title">Agents</span>
            <Bot className="h-[18px] w-[18px] text-[#555]" />
          </div>
          <div className="hw-stat-value">{data.agentCount}</div>
        </GlassCard>
        <GlassCard>
          <div className="flex items-center justify-between mb-4">
            <span className="hw-card-title">Test Runs</span>
            <Play className="h-[18px] w-[18px] text-[#555]" />
          </div>
          <div className="hw-stat-value">{data.runCount}</div>
        </GlassCard>
        <GlassCard className="!p-0 !min-h-0 overflow-hidden">
          <LcdPanel className="!rounded-2xl h-full flex flex-col justify-between p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[13px] font-semibold uppercase tracking-[0.5px] text-lcd-ink/80">Avg Score</span>
              <BarChart3 className="h-[18px] w-[18px] text-lcd-ink/60" />
            </div>
            <div className="text-[48px] font-light tracking-[-2px] text-lcd-ink tabular-nums">
              {data.avgScore !== null ? data.avgScore.toFixed(1) : "N/A"}
            </div>
            {data.avgScore !== null && (
              <div className="mt-1">
                <span className="lcd-badge">/ 10</span>
              </div>
            )}
          </LcdPanel>
        </GlassCard>
        <GlassCard>
          <div className="flex items-center justify-between mb-4">
            <span className="hw-card-title">Pass Rate</span>
            <CheckCircle className="h-[18px] w-[18px] text-[#555]" />
          </div>
          <div className="hw-stat-value">
            {data.passRate !== null ? `${data.passRate}%` : "N/A"}
          </div>
        </GlassCard>
      </div>

      {/* Quick Actions */}
      {data.agentCount === 0 ? (
        <div className="glass-bezel text-center py-8">
          <p className="text-[#A0A0A0] mb-4">Get started by creating your first agent</p>
          <HardwareButton href="/agents/new">
            <Plus className="h-4 w-4" />
            New Agent
          </HardwareButton>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <HardwareButton href="/agents/new">
            <Plus className="h-4 w-4" />
            New Agent
          </HardwareButton>
          <HardwareButton href="/runs/new">
            <Plus className="h-4 w-4" />
            Run Test
          </HardwareButton>
        </div>
      )}

      {/* Recent Runs */}
      <div>
        <SectionHeading>Recent Runs</SectionHeading>
        {data.recentRuns.length === 0 ? (
          <div className="glass-bezel text-center py-8">
            <p className="text-[#666]">
              No test runs yet. Create an agent, then start your first test run.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {data.recentRuns.map((run) => (
              <Link key={run.id} href={`/runs/${run.id}`}>
                <RackModule className="cursor-pointer">
                  <RackModuleHeader>
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-[15px] font-semibold text-[#E0E0E0] tracking-[0.2px] truncate">
                        {run.name}
                      </span>
                      {run.agentName && (
                        <span className="text-[11px] text-[#666] shrink-0">
                          {run.agentName}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      {run.aggregateScore !== null && (
                        <span className={`text-[15px] font-semibold tabular-nums ${scoreColor(run.aggregateScore)}`}>
                          {run.aggregateScore.toFixed(1)}
                        </span>
                      )}
                      <LedIndicator status={getRunLedStatus(run.status)} label={run.status} />
                    </div>
                  </RackModuleHeader>
                  <RackModuleFooter className="flex items-center justify-between pt-3">
                    <LcdStrip
                      label="CONVOS"
                      value={`${String(run.completedConversations).padStart(2, "0")}/${String(run.totalConversations).padStart(2, "0")}`}
                    />
                    <span className="text-[11px] text-[#555]">
                      {formatDate(run.createdAt)}
                    </span>
                  </RackModuleFooter>
                </RackModule>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

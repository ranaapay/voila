export const dynamic = "force-dynamic";

import Link from "next/link";
import { db } from "@/db";
import { agents, scenarios, testRuns } from "@/db/schema";
import { count, avg, sum, eq, desc } from "drizzle-orm";
import { Bot, FileText, Play, BarChart3, Plus } from "lucide-react";
import { getRunLedStatus } from "@/lib/utils";
import { GlassCard } from "@/components/hardware/glass-card";
import { LcdPanel } from "@/components/hardware/lcd-panel";
import { LcdStrip } from "@/components/hardware/lcd-strip";
import { LedIndicator } from "@/components/hardware/led-indicator";
import { RackModule, RackModuleHeader, RackModuleBody, RackModuleFooter, InfoRow } from "@/components/hardware/rack-module";
import { HardwareButton } from "@/components/hardware/hardware-button";
import { SectionHeading } from "@/components/hardware/section-heading";

async function getDashboardStats() {
  const [agentCount] = await db
    .select({ count: count() })
    .from(agents);

  const [scenarioCount] = await db
    .select({ count: count() })
    .from(scenarios);

  const [runCount] = await db
    .select({ count: count() })
    .from(testRuns);

  const [avgScore] = await db
    .select({ avg: avg(testRuns.aggregateScore) })
    .from(testRuns)
    .where(eq(testRuns.status, "completed"));

  const [tokenStats] = await db
    .select({
      totalTokens: sum(testRuns.totalTokensUsed),
      totalCost: sum(testRuns.totalCostCents),
    })
    .from(testRuns);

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
    .limit(5);

  return {
    agentCount: agentCount.count,
    scenarioCount: scenarioCount.count,
    runCount: runCount.count,
    avgScore: avgScore.avg ? Number(avgScore.avg) : null,
    totalTokens: tokenStats.totalTokens ? Number(tokenStats.totalTokens) : 0,
    totalCost: tokenStats.totalCost ? Number(tokenStats.totalCost) : 0,
    recentRuns,
  };
}

export default async function DashboardPage() {
  const stats = await getDashboardStats();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">Dashboard</h1>
        <p className="mt-2 text-[#666]">
          Overview of your voice AI evaluation runs.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <GlassCard>
          <div className="flex items-center justify-between mb-4">
            <span className="hw-card-title">Agents</span>
            <Bot className="h-[18px] w-[18px] text-[#555]" />
          </div>
          <div className="hw-stat-value">{stats.agentCount}</div>
        </GlassCard>
        <GlassCard>
          <div className="flex items-center justify-between mb-4">
            <span className="hw-card-title">Scenarios</span>
            <FileText className="h-[18px] w-[18px] text-[#555]" />
          </div>
          <div className="hw-stat-value">{stats.scenarioCount}</div>
        </GlassCard>
        <GlassCard>
          <div className="flex items-center justify-between mb-4">
            <span className="hw-card-title">Test Runs</span>
            <Play className="h-[18px] w-[18px] text-[#555]" />
          </div>
          <div className="hw-stat-value">{stats.runCount}</div>
        </GlassCard>
        <GlassCard className="!p-0 !min-h-0 overflow-hidden">
          <LcdPanel className="!rounded-2xl h-full flex flex-col justify-between p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[13px] font-semibold uppercase tracking-[0.5px] text-lcd-ink/80">Avg Score</span>
              <BarChart3 className="h-[18px] w-[18px] text-lcd-ink/60" />
            </div>
            <div className="text-[48px] font-light tracking-[-2px] text-lcd-ink tabular-nums">
              {stats.avgScore ? stats.avgScore.toFixed(1) : "N/A"}
            </div>
            {stats.avgScore && (
              <div className="mt-1">
                <span className="lcd-badge">/ 10</span>
              </div>
            )}
          </LcdPanel>
        </GlassCard>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-3">
        <HardwareButton href="/agents/new">
          <Plus className="h-4 w-4" />
          New Agent
        </HardwareButton>
        <HardwareButton href="/scenarios/new">
          <Plus className="h-4 w-4" />
          New Scenario
        </HardwareButton>
        <HardwareButton href="/runs/new">
          <Plus className="h-4 w-4" />
          New Test Run
        </HardwareButton>
      </div>

      {/* Recent Runs */}
      <div>
        <SectionHeading>Recent Test Runs</SectionHeading>
        {stats.recentRuns.length === 0 ? (
          <div className="glass-bezel text-center py-8">
            <p className="text-[#666]">
              No test runs yet. Create an agent and scenarios, then start your first test run.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {stats.recentRuns.map((run) => (
              <Link key={run.id} href={`/runs/${run.id}`}>
                <RackModule className="cursor-pointer">
                  <RackModuleHeader>
                    <span className="text-[15px] font-semibold text-[#E0E0E0] tracking-[0.2px]">
                      {run.name}
                    </span>
                    <LedIndicator status={getRunLedStatus(run.status)} label={run.status} />
                  </RackModuleHeader>
                  <RackModuleBody>
                    {run.agentName && (
                      <InfoRow label="Agent" value={run.agentName} />
                    )}
                    {run.aggregateScore !== null && (
                      <InfoRow
                        label="Score"
                        value={
                          <span className={run.aggregateScore >= 6 ? "text-green-500" : "text-hw-red"}>
                            {run.aggregateScore.toFixed(1)}
                          </span>
                        }
                      />
                    )}
                  </RackModuleBody>
                  <RackModuleFooter>
                    <LcdStrip
                      label="CONVOS"
                      value={`${String(run.completedConversations).padStart(2, "0")}/${String(run.totalConversations).padStart(2, "0")}`}
                    />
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

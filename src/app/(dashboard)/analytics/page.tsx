import { CheckCircle2, XCircle, TrendingUp, BarChart3 } from "lucide-react";
import {
  getScoreTrend,
  getScoreDistribution,
  getPassRateOverTime,
  getMetricAverages,
  getAgentComparison,
  getSummaryStats,
} from "./actions";
import {
  ScoreTrendChart,
  ScoreDistributionChart,
  PassRateChart,
  MetricAveragesChart,
  AgentComparisonChart,
} from "@/components/analytics/charts";
import { DateRangeSelector } from "@/components/analytics/date-range-selector";
import { GlassCard } from "@/components/hardware/glass-card";
import { LcdPanel } from "@/components/hardware/lcd-panel";
import { SectionHeading } from "@/components/hardware/section-heading";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ startDate?: string; endDate?: string }>;
}) {
  const params = await searchParams;

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const dateRange = {
    startDate: params.startDate ? new Date(params.startDate) : thirtyDaysAgo,
    endDate: params.endDate ? new Date(params.endDate) : now,
  };

  const [summary, scoreTrend, distribution, passRate, metricAvgs, agentComp] =
    await Promise.all([
      getSummaryStats(dateRange),
      getScoreTrend(dateRange),
      getScoreDistribution(dateRange),
      getPassRateOverTime(dateRange),
      getMetricAverages(dateRange),
      getAgentComparison(dateRange),
    ]);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">Analytics</h1>
          <p className="mt-2 text-[#666]">
            Trends, distributions, and performance insights across all evaluation runs.
          </p>
        </div>
        <DateRangeSelector />
      </div>

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <GlassCard>
          <div className="flex items-center justify-between mb-4">
            <span className="hw-card-title">Completed Runs</span>
            <TrendingUp className="h-[18px] w-[18px] text-[#555]" />
          </div>
          <div className="hw-stat-value">{summary.completedRuns}</div>
          <p className="text-[11px] text-[#666] mt-1">
            {summary.completedConversations} conversations evaluated
          </p>
        </GlassCard>
        <GlassCard className="!p-0 !min-h-0 overflow-hidden">
          <LcdPanel className="!rounded-2xl h-full flex flex-col justify-between p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[13px] font-semibold uppercase tracking-[0.5px] text-lcd-ink/80">Average Score</span>
              <BarChart3 className="h-[18px] w-[18px] text-lcd-ink/60" />
            </div>
            <div className="text-[48px] font-light tracking-[-2px] text-lcd-ink tabular-nums">
              {summary.averageScore !== null ? summary.averageScore.toFixed(1) : "N/A"}
            </div>
            <p className="text-[11px] text-lcd-ink/60 mt-1">
              Across {summary.totalEvaluations} evaluations
            </p>
          </LcdPanel>
        </GlassCard>
        <GlassCard>
          <div className="flex items-center justify-between mb-4">
            <span className="hw-card-title">Pass Rate</span>
            <CheckCircle2 className="h-[18px] w-[18px] text-[#555]" />
          </div>
          <div className="hw-stat-value">{summary.passRate}<span className="text-2xl text-[#666]">%</span></div>
          <p className="text-[11px] text-[#666] mt-1">
            Of all completed evaluations
          </p>
        </GlassCard>
        <GlassCard>
          <div className="flex items-center justify-between mb-4">
            <span className="hw-card-title">Pass Threshold</span>
            <XCircle className="h-[18px] w-[18px] text-[#555]" />
          </div>
          <div className="hw-stat-value">6.0<span className="text-2xl text-[#666]"> / 10</span></div>
          <p className="text-[11px] text-[#666] mt-1">
            No metric scored 0 &amp; avg &ge; 6
          </p>
        </GlassCard>
      </div>

      {/* Charts Row 1 */}
      <SectionHeading>Score Analysis</SectionHeading>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass-bezel">
          <h4 className="text-[13px] font-semibold text-[#A0A0A0] uppercase tracking-[0.5px] mb-1">Score Trend</h4>
          <p className="text-[11px] text-[#555] mb-4">Aggregate scores over time (most recent 50 runs)</p>
          <ScoreTrendChart data={scoreTrend} />
        </div>
        <div className="glass-bezel">
          <h4 className="text-[13px] font-semibold text-[#A0A0A0] uppercase tracking-[0.5px] mb-1">Score Distribution</h4>
          <p className="text-[11px] text-[#555] mb-4">How evaluation scores are distributed</p>
          <ScoreDistributionChart data={distribution} />
        </div>
      </div>

      {/* Charts Row 2 */}
      <SectionHeading>Performance Metrics</SectionHeading>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass-bezel">
          <h4 className="text-[13px] font-semibold text-[#A0A0A0] uppercase tracking-[0.5px] mb-1">Pass Rate Over Time</h4>
          <p className="text-[11px] text-[#555] mb-4">Percentage of passing evaluations per run</p>
          <PassRateChart data={passRate} />
        </div>
        <div className="glass-bezel">
          <h4 className="text-[13px] font-semibold text-[#A0A0A0] uppercase tracking-[0.5px] mb-1">Metric Averages</h4>
          <p className="text-[11px] text-[#555] mb-4">Average normalized score per evaluation metric</p>
          <MetricAveragesChart data={metricAvgs} />
        </div>
      </div>

      {/* Charts Row 3 */}
      <SectionHeading>Agent Comparison</SectionHeading>
      <div className="glass-bezel">
        <h4 className="text-[13px] font-semibold text-[#A0A0A0] uppercase tracking-[0.5px] mb-1">Agent Comparison</h4>
        <p className="text-[11px] text-[#555] mb-4">Average score by agent across all completed runs</p>
        <AgentComparisonChart data={agentComp} />
      </div>
    </div>
  );
}

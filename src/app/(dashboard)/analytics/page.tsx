import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ startDate?: string; endDate?: string }>;
}) {
  const params = await searchParams;

  // Default to last 30 days if no date range specified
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
          <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="mt-2 text-muted-foreground">
            Trends, distributions, and performance insights across all evaluation
            runs.
          </p>
        </div>
        <DateRangeSelector />
      </div>

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Completed Runs
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.completedRuns}</div>
            <p className="text-xs text-muted-foreground">
              {summary.completedConversations} conversations evaluated
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Average Score
            </CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {summary.averageScore !== null
                ? `${summary.averageScore.toFixed(1)} / 10`
                : "N/A"}
            </div>
            <p className="text-xs text-muted-foreground">
              Across {summary.totalEvaluations} evaluations
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pass Rate</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.passRate}%</div>
            <p className="text-xs text-muted-foreground">
              Of all completed evaluations
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Pass Threshold
            </CardTitle>
            <XCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">6.0 / 10</div>
            <p className="text-xs text-muted-foreground">
              No metric scored 0 &amp; avg &ge; 6
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 1: Score Trend + Distribution */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Score Trend</CardTitle>
            <CardDescription>
              Aggregate scores over time (most recent 50 runs)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScoreTrendChart data={scoreTrend} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Score Distribution</CardTitle>
            <CardDescription>
              How evaluation scores are distributed
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScoreDistributionChart data={distribution} />
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2: Pass Rate + Metric Averages */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Pass Rate Over Time</CardTitle>
            <CardDescription>
              Percentage of passing evaluations per run
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PassRateChart data={passRate} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Metric Averages</CardTitle>
            <CardDescription>
              Average normalized score per evaluation metric
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MetricAveragesChart data={metricAvgs} />
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 3: Agent Comparison */}
      <Card>
        <CardHeader>
          <CardTitle>Agent Comparison</CardTitle>
          <CardDescription>
            Average score by agent across all completed runs
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AgentComparisonChart data={agentComp} />
        </CardContent>
      </Card>
    </div>
  );
}

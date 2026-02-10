"use client";

import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";

interface ScoreTrendData {
  id: string;
  name: string;
  score: number | null;
  date: string;
  agentName: string;
}

interface DistributionData {
  range: string;
  count: number;
}

interface PassRateData {
  id: string;
  name: string;
  date: string;
  passRate: number;
  passed: number;
  total: number;
}

interface MetricData {
  metric: string;
  average: number;
  maxScore: number;
  normalized: number;
  count: number;
}

interface AgentData {
  name: string;
  model: string;
  avgScore: number;
  runs: number;
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(iso));
}

export function ScoreTrendChart({ data }: { data: ScoreTrendData[] }) {
  if (data.length === 0) {
    return <EmptyState message="No completed runs yet" />;
  }

  const chartData = data.map((d) => ({
    name: d.name.length > 15 ? d.name.slice(0, 15) + "..." : d.name,
    score: d.score,
    date: formatDate(d.date),
    fullName: d.name,
    agent: d.agentName,
  }));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis
          dataKey="date"
          className="text-xs fill-muted-foreground"
          tick={{ fontSize: 12 }}
        />
        <YAxis
          domain={[0, 10]}
          className="text-xs fill-muted-foreground"
          tick={{ fontSize: 12 }}
        />
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const d = payload[0].payload;
            return (
              <div className="rounded-lg border bg-background p-3 shadow-md">
                <p className="font-medium">{d.fullName}</p>
                <p className="text-sm text-muted-foreground">{d.agent}</p>
                <p className="text-sm font-semibold mt-1">
                  Score: {d.score !== null ? d.score.toFixed(1) : "N/A"} / 10
                </p>
              </div>
            );
          }}
        />
        <ReferenceLine y={6} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" strokeOpacity={0.5} />
        <Line
          type="monotone"
          dataKey="score"
          stroke="hsl(var(--primary))"
          strokeWidth={2}
          dot={{ r: 4, fill: "hsl(var(--primary))" }}
          activeDot={{ r: 6 }}
          connectNulls
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function ScoreDistributionChart({ data }: { data: DistributionData[] }) {
  const hasData = data.some((d) => d.count > 0);
  if (!hasData) {
    return <EmptyState message="No evaluation scores yet" />;
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis
          dataKey="range"
          className="text-xs fill-muted-foreground"
          tick={{ fontSize: 12 }}
        />
        <YAxis
          className="text-xs fill-muted-foreground"
          tick={{ fontSize: 12 }}
          allowDecimals={false}
        />
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const d = payload[0].payload;
            return (
              <div className="rounded-lg border bg-background p-3 shadow-md">
                <p className="text-sm">Score range: {d.range}</p>
                <p className="text-sm font-semibold">{d.count} evaluation{d.count !== 1 ? "s" : ""}</p>
              </div>
            );
          }}
        />
        <Bar
          dataKey="count"
          fill="hsl(var(--primary))"
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PassRateChart({ data }: { data: PassRateData[] }) {
  if (data.length === 0) {
    return <EmptyState message="No completed runs yet" />;
  }

  const chartData = data.map((d) => ({
    name: d.name.length > 15 ? d.name.slice(0, 15) + "..." : d.name,
    passRate: d.passRate,
    date: formatDate(d.date),
    fullName: d.name,
    passed: d.passed,
    total: d.total,
  }));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis
          dataKey="date"
          className="text-xs fill-muted-foreground"
          tick={{ fontSize: 12 }}
        />
        <YAxis
          domain={[0, 100]}
          className="text-xs fill-muted-foreground"
          tick={{ fontSize: 12 }}
          tickFormatter={(v) => `${v}%`}
        />
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const d = payload[0].payload;
            return (
              <div className="rounded-lg border bg-background p-3 shadow-md">
                <p className="font-medium">{d.fullName}</p>
                <p className="text-sm font-semibold mt-1">
                  Pass rate: {d.passRate}% ({d.passed}/{d.total})
                </p>
              </div>
            );
          }}
        />
        <Line
          type="monotone"
          dataKey="passRate"
          stroke="hsl(142 76% 36%)"
          strokeWidth={2}
          dot={{ r: 4, fill: "hsl(142 76% 36%)" }}
          activeDot={{ r: 6 }}
          connectNulls
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function MetricAveragesChart({ data }: { data: MetricData[] }) {
  if (data.length === 0) {
    return <EmptyState message="No metric scores yet" />;
  }

  const chartData = data.map((d) => ({
    metric: d.metric.length > 20 ? d.metric.slice(0, 20) + "..." : d.metric,
    fullName: d.metric,
    normalized: Number(d.normalized.toFixed(1)),
    count: d.count,
  }));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis
          type="number"
          domain={[0, 10]}
          className="text-xs fill-muted-foreground"
          tick={{ fontSize: 12 }}
        />
        <YAxis
          type="category"
          dataKey="metric"
          className="text-xs fill-muted-foreground"
          tick={{ fontSize: 11 }}
          width={100}
        />
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const d = payload[0].payload;
            return (
              <div className="rounded-lg border bg-background p-3 shadow-md">
                <p className="font-medium">{d.fullName}</p>
                <p className="text-sm font-semibold mt-1">
                  Avg: {d.normalized} / 10
                </p>
                <p className="text-xs text-muted-foreground">{d.count} evaluations</p>
              </div>
            );
          }}
        />
        <ReferenceLine x={6} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" strokeOpacity={0.5} />
        <Bar
          dataKey="normalized"
          fill="hsl(var(--primary))"
          radius={[0, 4, 4, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function AgentComparisonChart({ data }: { data: AgentData[] }) {
  if (data.length === 0) {
    return <EmptyState message="No agent data yet" />;
  }

  const chartData = data.map((d) => ({
    name: d.name.length > 15 ? d.name.slice(0, 15) + "..." : d.name,
    fullName: d.name,
    avgScore: Number(d.avgScore.toFixed(1)),
    model: d.model,
    runs: d.runs,
  }));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis
          dataKey="name"
          className="text-xs fill-muted-foreground"
          tick={{ fontSize: 12 }}
        />
        <YAxis
          domain={[0, 10]}
          className="text-xs fill-muted-foreground"
          tick={{ fontSize: 12 }}
        />
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const d = payload[0].payload;
            return (
              <div className="rounded-lg border bg-background p-3 shadow-md">
                <p className="font-medium">{d.fullName}</p>
                <p className="text-xs text-muted-foreground">{d.model}</p>
                <p className="text-sm font-semibold mt-1">
                  Avg score: {d.avgScore} / 10
                </p>
                <p className="text-xs text-muted-foreground">{d.runs} run{d.runs !== 1 ? "s" : ""}</p>
              </div>
            );
          }}
        />
        <ReferenceLine y={6} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" strokeOpacity={0.5} />
        <Bar
          dataKey="avgScore"
          fill="hsl(var(--primary))"
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex h-[300px] items-center justify-center text-muted-foreground">
      <p>{message}</p>
    </div>
  );
}

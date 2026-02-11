export const dynamic = "force-dynamic";

import Link from "next/link";
import { db } from "@/db";
import { agents, scenarios, testRuns, evaluations } from "@/db/schema";
import { count, avg, sum, eq, desc } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Bot, FileText, Play, BarChart3, Plus } from "lucide-react";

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
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="mt-2 text-muted-foreground">
          Overview of your voice AI evaluation runs.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Agents</CardTitle>
            <Bot className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.agentCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Scenarios</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.scenarioCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Test Runs</CardTitle>
            <Play className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.runCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Score</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.avgScore ? `${stats.avgScore.toFixed(1)} / 10` : "N/A"}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/agents/new">
            <Plus className="mr-2 h-4 w-4" />
            New Agent
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/scenarios/new">
            <Plus className="mr-2 h-4 w-4" />
            New Scenario
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/runs/new">
            <Plus className="mr-2 h-4 w-4" />
            New Test Run
          </Link>
        </Button>
      </div>

      {/* Recent Runs */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Recent Test Runs</h2>
        {stats.recentRuns.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center">
              <p className="text-muted-foreground">
                No test runs yet. Create an agent and scenarios, then start your
                first test run.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {stats.recentRuns.map((run) => (
              <Link key={run.id} href={`/runs/${run.id}`}>
                <Card className="hover:border-primary/50 transition-colors cursor-pointer">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg">{run.name}</CardTitle>
                      <Badge
                        variant={
                          run.status === "completed"
                            ? "default"
                            : run.status === "failed"
                              ? "destructive"
                              : "secondary"
                        }
                      >
                        {run.status}
                      </Badge>
                    </div>
                    {run.agentName && (
                      <CardDescription>
                        Agent: {run.agentName}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2">
                      {run.aggregateScore !== null && (
                        <Badge
                          variant={
                            run.aggregateScore >= 6 ? "default" : "destructive"
                          }
                        >
                          Score: {run.aggregateScore.toFixed(1)}
                        </Badge>
                      )}
                      <Badge variant="outline">
                        {run.completedConversations}/{run.totalConversations}{" "}
                        convos
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConversationTable } from "@/components/runs/conversation-table";
import { VoiceRunContent } from "@/components/voice/voice-run-content";
import { getTestRun, getRunRegression } from "../actions";
import { getSessionsForTestRun } from "@/lib/realtime-voice";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";

export default async function RunDetailPage({
  params,
}: {
  params: Promise<{ runId: string }>;
}) {
  const { runId } = await params;
  const run = await getTestRun(runId);

  if (!run) {
    notFound();
  }

  const isRunning = run.status === "running";
  const isPending = run.status === "pending";
  const regression = run.status === "completed" ? await getRunRegression(runId) : null;

  // Fetch voice sessions
  const voiceSessions = await getSessionsForTestRun(runId);

  // Get scenarios for this run
  const runScenarios = run.testRunScenarios
    .map((trs) => trs.scenario)
    .filter((s): s is NonNullable<typeof s> => s !== null);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{run.name}</h1>
          <p className="mt-2 text-muted-foreground">
            Testing: {run.livekitAgentName ?? "Unknown agent"} | Persona: {run.agent?.name ?? "Unknown"} ({run.agent?.model})
          </p>
        </div>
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

      {/* Voice test content */}
      {(isPending || isRunning) && (
        <VoiceRunContent
          testRunId={runId}
          agentId={run.agentId}
          scenarios={runScenarios.map((s) => ({ id: s.id, name: s.name }))}
          sessions={voiceSessions.map((s) => ({
            id: s.id,
            scenarioId: s.scenarioId,
            roomName: s.roomName,
            status: s.status as "pending" | "connecting" | "active" | "ended" | "failed",
            agentConnectionUrl: s.agentConnectionUrl,
            agentToken: s.agentToken,
            turnCount: s.turnCount,
            liveTranscript: (s.liveTranscript as Array<{
              role: "caller" | "agent";
              content: string;
              timestamp: string;
            }>) || [],
            conversationId: s.conversationId,
            errorMessage: s.errorMessage,
            dispatchedAgentName: s.dispatchedAgentName,
            dispatchId: s.dispatchId,
            dispatchError: s.dispatchError,
            callerAgentSpawned: s.callerAgentSpawned,
            callerAgentError: s.callerAgentError,
          }))}
        />
      )}

      {regression && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="flex items-center gap-3 py-4">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
            <div className="text-sm">
              <span className="font-medium text-destructive">Regression detected: </span>
              Score dropped by {Math.abs(regression.delta).toFixed(1)} points from{" "}
              <Link href={`/runs/${regression.previousRunId}`} className="font-medium underline">
                {regression.previousRunName}
              </Link>{" "}
              ({regression.previousScore.toFixed(1)} → {regression.currentScore.toFixed(1)})
            </div>
          </CardContent>
        </Card>
      )}

      {run.status === "completed" && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Aggregate Score</CardDescription>
                <CardTitle className="text-2xl">
                  {run.aggregateScore?.toFixed(1) ?? "N/A"} / 10
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Conversations</CardDescription>
                <CardTitle className="text-2xl">
                  {run.completedConversations} / {run.totalConversations}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Tokens Used</CardDescription>
                <CardTitle className="text-2xl">
                  {run.totalTokensUsed.toLocaleString()}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Cost</CardDescription>
                <CardTitle className="text-2xl">
                  ${(run.totalCostCents / 100).toFixed(4)}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          {run.conversations.length > 0 && (
            <ConversationTable
              runId={runId}
              conversations={run.conversations.map((convo) => {
                const evaluation = convo.evaluations[0];
                return {
                  id: convo.id,
                  status: convo.status,
                  turnCount: convo.turnCount,
                  scenarioId: convo.scenarioId,
                  scenarioName: convo.scenario?.name ?? "Unknown",
                  overallScore: evaluation?.overallScore ?? null,
                  passFail: evaluation?.passFail ?? null,
                };
              })}
            />
          )}
        </>
      )}
    </div>
  );
}

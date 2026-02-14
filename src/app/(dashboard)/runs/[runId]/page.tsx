import { notFound } from "next/navigation";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { ConversationTable } from "@/components/runs/conversation-table";
import { VoiceRunContent } from "@/components/voice/voice-run-content";
import { LcdPanel } from "@/components/hardware/lcd-panel";
import { LedIndicator } from "@/components/hardware/led-indicator";
import { GlassCard } from "@/components/hardware/glass-card";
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
  const isVoiceRun = run.mode === "voice";
  const regression = run.status === "completed" ? await getRunRegression(runId) : null;

  // Fetch voice sessions for voice runs
  const voiceSessions = isVoiceRun ? await getSessionsForTestRun(runId) : [];

  // Get scenarios for this run
  const runScenarios = run.testRunScenarios
    .map((trs) => trs.scenario)
    .filter((s): s is NonNullable<typeof s> => s !== null);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">{run.name}</h1>
          <p className="mt-2 text-[#666]">
            {isVoiceRun
              ? <>Testing: {run.livekitAgentName ?? "Unknown agent"} | Persona: {run.agent?.name ?? "Unknown"} ({run.agent?.model})</>
              : <>Persona: {run.agent?.name ?? "Unknown"} ({run.agent?.model})</>
            }
          </p>
        </div>
        <LedIndicator
          status={
            run.status === "completed"
              ? "completed"
              : run.status === "failed"
                ? "failed"
                : run.status === "running"
                  ? "running"
                  : "pending"
          }
          label={run.status}
        />
      </div>

      {/* Voice test content */}
      {isVoiceRun && (isPending || isRunning) && (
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
            <GlassCard className="!p-0 !min-h-0 overflow-hidden">
              <LcdPanel className="!rounded-2xl p-5">
                <span className="text-[11px] font-semibold uppercase tracking-[0.5px] text-lcd-ink/70">Aggregate Score</span>
                <div className="text-3xl font-light text-lcd-ink mt-1 tabular-nums">
                  {run.aggregateScore?.toFixed(1) ?? "N/A"} <span className="text-lg text-lcd-ink/60">/ 10</span>
                </div>
              </LcdPanel>
            </GlassCard>
            <GlassCard className="!min-h-0 !p-5">
              <span className="hw-card-title">Conversations</span>
              <div className="text-2xl font-light text-[#E0E0E0] mt-1 tabular-nums">
                {run.completedConversations} / {run.totalConversations}
              </div>
            </GlassCard>
            <GlassCard className="!min-h-0 !p-5">
              <span className="hw-card-title">Tokens Used</span>
              <div className="text-2xl font-light text-[#E0E0E0] mt-1 tabular-nums">
                {run.totalTokensUsed.toLocaleString()}
              </div>
            </GlassCard>
            <GlassCard className="!min-h-0 !p-5">
              <span className="hw-card-title">Cost</span>
              <div className="text-2xl font-light text-[#E0E0E0] mt-1 tabular-nums">
                ${(run.totalCostCents / 100).toFixed(4)}
              </div>
            </GlassCard>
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

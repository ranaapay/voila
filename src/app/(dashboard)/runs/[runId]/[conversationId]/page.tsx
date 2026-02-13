import { notFound } from "next/navigation";
import { db } from "@/db";
import { conversations, voiceTelemetry, livekitSessions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TranscriptViewer } from "@/components/conversations/transcript-viewer";
import { ScorePanel } from "@/components/conversations/score-panel";
import { AudioFeaturesPanel } from "@/components/audio/audio-features-panel";
import { InterruptionMetricsPanel } from "@/components/audio/interruption-metrics-panel";
import { VoilaScoreBadge } from "@/components/score/voila-score-badge";
import { DimensionBars } from "@/components/score/dimension-bars";
import { LatencyCard } from "@/components/telemetry/latency-card";
import { TimelineVisualization } from "@/components/telemetry/timeline-visualization";
import Link from "next/link";
import type { AudioFeatures } from "@/lib/audio/features";
import type { VoilaScoreResult } from "@/lib/evaluation/voila-score";
import type { TurnTelemetry, SessionTelemetry } from "@/db/schema/voice-telemetry";

async function getConversation(conversationId: string) {
  return db.query.conversations.findFirst({
    where: eq(conversations.id, conversationId),
    with: {
      scenario: true,
      agent: true,
      audioUpload: true,
      evaluations: {
        with: {
          scores: true,
        },
      },
    },
  });
}

export default async function RunConversationDetailPage({
  params,
}: {
  params: Promise<{ runId: string; conversationId: string }>;
}) {
  const { runId, conversationId } = await params;
  const conversation = await getConversation(conversationId);

  if (!conversation) {
    notFound();
  }

  const evaluation = conversation.evaluations[0];
  const transcript = (conversation.transcript ?? []) as Array<{
    role: "caller" | "agent";
    content: string;
    timestamp?: string;
  }>;

  // Fetch metrics to get category for score grouping
  const allMetrics = await db.query.metrics.findMany();
  const metricCategoryMap = new Map(
    allMetrics.map((m) => [m.name, m.category as "content" | "voice"])
  );

  const scoredWithCategory = (evaluation?.scores ?? []).map((s) => ({
    ...s,
    category: metricCategoryMap.get(s.metricName) ?? ("content" as const),
  }));

  const audioFeatures = conversation.audioFeatures as AudioFeatures | null;
  const audioUpload = conversation.audioUpload;
  const agent = conversation.agent;

  // Get Turn-Taking Quality score if available
  const turnTakingScore = evaluation?.scores.find(
    (s) => s.metricName === "Turn-Taking Quality"
  )?.score;

  // Fetch voice telemetry and egress info for livekit conversations
  let telemetryData: {
    turnTelemetry: TurnTelemetry[];
    sessionTelemetry: SessionTelemetry | null;
    voilaScore: VoilaScoreResult | null;
  } | null = null;
  let egressAudioUrl: string | null = null;

  if (conversation.source === "livekit" && conversation.livekitSessionId) {
    const [telemetry, livekitSession] = await Promise.all([
      db.query.voiceTelemetry.findFirst({
        where: eq(voiceTelemetry.sessionId, conversation.livekitSessionId),
      }),
      db.query.livekitSessions.findFirst({
        where: eq(livekitSessions.id, conversation.livekitSessionId),
      }),
    ]);
    if (telemetry) {
      telemetryData = {
        turnTelemetry: telemetry.turnTelemetry ?? [],
        sessionTelemetry: telemetry.sessionTelemetry,
        voilaScore: telemetry.voilaScore,
      };
    }
    if (livekitSession?.recordingUrl) {
      egressAudioUrl = `/api/egress/${conversation.livekitSessionId}/audio`;
    }
  }

  const title = conversation.scenario?.name ?? (agent?.name ?? "Conversation");
  const formattedDate = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(conversation.createdAt);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
          <Link href={`/runs/${runId}`} className="hover:underline">
            Back to Run
          </Link>
        </div>
        <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">
          {title}
        </h1>
        <div className="mt-2 flex items-center gap-3">
          <Badge variant="outline">
            {conversation.source === "import" ? "API Import" : conversation.source === "upload" ? "Audio Upload" : conversation.source === "livekit" ? "LiveKit Voice" : "Simulation"}
          </Badge>
          <Badge
            variant={
              conversation.status === "completed" ? "default" : "destructive"
            }
          >
            {conversation.status}
          </Badge>
          <span className="text-sm text-muted-foreground">
            {conversation.turnCount} turns
          </span>
          <span className="text-sm text-muted-foreground">
            Stop reason: {conversation.stopReason}
          </span>
          <span className="text-sm text-muted-foreground">
            {conversation.tokensUsed.toLocaleString()} tokens
          </span>
          <span className="text-sm text-muted-foreground">
            ${(conversation.costCents / 100).toFixed(4)}
          </span>
          <span className="text-sm text-muted-foreground">
            {formattedDate}
          </span>
        </div>
      </div>

      {audioUpload && (
        <Card>
          <CardContent className="p-4">
            <audio
              controls
              className="w-full"
              src={`/api/audio/${audioUpload.id}/file`}
            >
              Your browser does not support the audio element.
            </audio>
          </CardContent>
        </Card>
      )}

      {egressAudioUrl && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Session Recording</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <audio
              controls
              className="w-full"
              src={egressAudioUrl}
            >
              Your browser does not support the audio element.
            </audio>
          </CardContent>
        </Card>
      )}

      {/* Interruption Metrics - Show prominently when available */}
      {audioFeatures && audioFeatures.totalInterruptions > 0 && (
        <InterruptionMetricsPanel
          audioFeatures={audioFeatures}
          turnTakingScore={turnTakingScore}
        />
      )}

      {/* Voila Score Section - Only for LiveKit conversations with telemetry */}
      {telemetryData?.voilaScore && (
        <Card>
          <CardHeader>
            <CardTitle>Voila Score</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              <VoilaScoreBadge
                score={telemetryData.voilaScore.overall}
                grade={telemetryData.voilaScore.grade}
              />
              <DimensionBars dimensions={telemetryData.voilaScore.breakdown} />
            </div>

            {telemetryData.sessionTelemetry && (
              <LatencyCard
                avgMs={telemetryData.sessionTelemetry.avgResponseMs}
                p50Ms={telemetryData.sessionTelemetry.p50ResponseMs}
                p95Ms={telemetryData.sessionTelemetry.p95ResponseMs}
                maxMs={telemetryData.sessionTelemetry.maxResponseMs}
              />
            )}

            {telemetryData.turnTelemetry.length > 0 && telemetryData.sessionTelemetry && (
              <TimelineVisualization
                turns={telemetryData.turnTelemetry}
                totalDurationMs={telemetryData.sessionTelemetry.totalDurationMs}
              />
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Transcript</CardTitle>
            </CardHeader>
            <CardContent>
              {transcript.length > 0 ? (
                <TranscriptViewer transcript={transcript} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  No transcript available.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {evaluation ? (
            <ScorePanel
              overallScore={evaluation.overallScore}
              passFail={evaluation.passFail}
              scores={scoredWithCategory}
            />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Evaluation</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  No evaluation results yet.
                </p>
              </CardContent>
            </Card>
          )}

          {audioFeatures && (
            <AudioFeaturesPanel audioFeatures={audioFeatures} />
          )}
        </div>
      </div>
    </div>
  );
}

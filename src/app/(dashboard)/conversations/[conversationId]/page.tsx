import { notFound } from "next/navigation";
import { TranscriptViewer } from "@/components/conversations/transcript-viewer";
import { ScorePanel } from "@/components/conversations/score-panel";
import { VoilaScoreBadge } from "@/components/score/voila-score-badge";
import { DimensionBars } from "@/components/score/dimension-bars";
import { SessionPlayer } from "@/components/telemetry/session-player";
import { AnalysisPanel } from "@/components/telemetry/analysis-panel";
import { LedIndicator } from "@/components/hardware/led-indicator";
import { SectionHeading } from "@/components/hardware/section-heading";
import { getConversation } from "../actions";
import { db } from "@/db";
import { voiceTelemetry, livekitSessions } from "@/db/schema";
import { eq } from "drizzle-orm";
import Link from "next/link";
import type { AudioFeatures } from "@/lib/audio/features";
import type { VoilaScoreResult } from "@/lib/evaluation/voila-score";
import type { TurnTelemetry, SessionTelemetry } from "@/db/schema/voice-telemetry";

export default async function ConversationDetailPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;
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

  const title = conversation.source === "import"
    ? (agent?.name ?? "Imported Conversation")
    : conversation.source === "livekit"
      ? (agent?.name ?? "LiveKit Conversation")
      : (audioUpload?.fileName ?? "Conversation");
  const formattedDate = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(conversation.createdAt);

  const sourceLabel =
    conversation.source === "import"
      ? "API Import"
      : conversation.source === "upload"
        ? "Audio Upload"
        : conversation.source === "livekit"
          ? "LiveKit Voice"
          : "Simulation";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link
          href={conversation.testRunId ? `/runs/${conversation.testRunId}` : "/conversations"}
          className="text-[11px] font-bold uppercase tracking-wider text-[#555] hover:text-[#888] transition-colors"
        >
          &larr; {conversation.testRunId ? "Back to Run" : "Back to Conversations"}
        </Link>
        <div className="flex items-start justify-between mt-2">
          <div>
            <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">
              {title}
            </h1>
            <div className="mt-2 flex items-center gap-3">
              <LedIndicator
                status={conversation.status === "completed" ? "completed" : conversation.status === "running" ? "running" : conversation.status === "failed" ? "failed" : "pending"}
                label={conversation.status}
              />
<span className="text-[11px] text-[#666] font-mono tabular-nums">
                {conversation.turnCount} turns
              </span>
              <span className="text-[11px] text-[#555] font-mono">
                {formattedDate}
              </span>
              <span className="lcd-badge">{sourceLabel}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Session Player + Timeline */}
      {egressAudioUrl && (
        <SessionPlayer
          audioUrl={egressAudioUrl}
          label="Session Recording"
          turns={telemetryData?.turnTelemetry}
          totalDurationMs={telemetryData?.sessionTelemetry?.totalDurationMs}
        />
      )}
      {audioUpload && !egressAudioUrl && (
        <SessionPlayer
          audioUrl={`/api/audio/${audioUpload.id}/file`}
          label="Audio Playback"
        />
      )}

      {/* Voila Score Dimensions (LiveKit only) */}
      {telemetryData?.voilaScore && (
        <div className="glass-bezel">
          <div className="flex items-center justify-between !mb-6">
            <SectionHeading className="!mb-0">Voila Score</SectionHeading>
            <div className="flex items-center gap-3">
              <VoilaScoreBadge
                score={telemetryData.voilaScore.overall}
                grade={telemetryData.voilaScore.grade}
                size="sm"
              />
            </div>
          </div>
          <DimensionBars dimensions={telemetryData.voilaScore.breakdown} />
        </div>
      )}

      {/* Analysis */}
      <AnalysisPanel
        sessionTelemetry={telemetryData?.sessionTelemetry}
        audioFeatures={audioFeatures}
      />

      {/* Transcript + Evaluation (50/50) */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass-bezel">
          <SectionHeading>Transcript</SectionHeading>
          {transcript.length > 0 ? (
            <TranscriptViewer transcript={transcript} />
          ) : (
            <p className="text-[11px] text-[#555]">
              No transcript available.
            </p>
          )}
        </div>
        {evaluation ? (
          <ScorePanel
            overallScore={evaluation.overallScore}
            passFail={evaluation.passFail}
            scores={scoredWithCategory}
          />
        ) : (
          <div className="glass-bezel">
            <SectionHeading className="!mb-2">Evaluation</SectionHeading>
            <p className="text-[11px] text-[#555]">
              No evaluation results yet.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

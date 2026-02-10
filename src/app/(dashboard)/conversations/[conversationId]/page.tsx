import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TranscriptViewer } from "@/components/conversations/transcript-viewer";
import { ScorePanel } from "@/components/conversations/score-panel";
import { AudioFeaturesPanel } from "@/components/audio/audio-features-panel";
import { InterruptionMetricsPanel } from "@/components/audio/interruption-metrics-panel";
import { getConversation } from "../actions";
import { db } from "@/db";
import Link from "next/link";
import type { AudioFeatures } from "@/lib/audio/features";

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

  // Get Turn-Taking Quality score if available
  const turnTakingScore = evaluation?.scores.find(
    (s) => s.metricName === "Turn-Taking Quality"
  )?.score;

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

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
          <Link href="/conversations" className="hover:underline">
            Back to Conversations
          </Link>
        </div>
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <div className="mt-2 flex items-center gap-3">
          <Badge variant="outline">
            {conversation.source === "import" ? "API Import" : conversation.source === "upload" ? "Audio Upload" : "Simulation"}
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

      {/* Interruption Metrics - Show prominently when available */}
      {audioFeatures && audioFeatures.totalInterruptions > 0 && (
        <InterruptionMetricsPanel
          audioFeatures={audioFeatures}
          turnTakingScore={turnTakingScore}
        />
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

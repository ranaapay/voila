import { notFound } from "next/navigation";
import { db } from "@/db";
import { conversations } from "@/db/schema";
import { eq } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TranscriptViewer } from "@/components/conversations/transcript-viewer";
import { ScorePanel } from "@/components/conversations/score-panel";
import Link from "next/link";

async function getConversation(conversationId: string) {
  return db.query.conversations.findFirst({
    where: eq(conversations.id, conversationId),
    with: {
      scenario: true,
      agent: true,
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

  const agent = conversation.agent;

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
            {conversation.source === "import" ? "API Import" : "Simulation"}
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
              scores={evaluation?.scores ?? []}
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
        </div>
      </div>
    </div>
  );
}

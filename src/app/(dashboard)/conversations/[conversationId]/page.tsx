import { notFound } from "next/navigation";
import { TranscriptViewer } from "@/components/conversations/transcript-viewer";
import { ScorePanel } from "@/components/conversations/score-panel";
import { LedIndicator } from "@/components/hardware/led-indicator";
import { SectionHeading } from "@/components/hardware/section-heading";
import { getConversation } from "../actions";
import Link from "next/link";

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

  const agent = conversation.agent;

  const title = conversation.source === "import"
    ? (agent?.name ?? "Imported Conversation")
    : (agent?.name ?? "Conversation");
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
      : "Simulation";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link
          href="/conversations"
          className="text-[11px] font-bold uppercase tracking-wider text-[#555] hover:text-[#888] transition-colors"
        >
          &larr; Back to Conversations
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
              <span className="lcd-badge">{sourceLabel}</span>
              <span className="text-[11px] text-[#666] font-mono tabular-nums">
                {conversation.turnCount} turns
              </span>
              <span className="text-[11px] text-[#555] font-mono">
                {formattedDate}
              </span>
            </div>
          </div>
        </div>
      </div>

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
            scores={evaluation?.scores ?? []}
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

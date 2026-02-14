import { getAllConversations } from "./actions";
import { UploadedConversationList } from "@/components/conversations/uploaded-conversation-list";

export default async function ConversationsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  const params = await searchParams;

  const filters = {
    source: (params.source as "all" | "upload" | "import" | "livekit") ?? "all",
    passFail: (params.passFail as "all" | "pass" | "fail") ?? "all",
    scoreMin: params.scoreMin ? parseFloat(params.scoreMin) : undefined,
    scoreMax: params.scoreMax ? parseFloat(params.scoreMax) : undefined,
    search: params.search ?? undefined,
  };

  const { items: conversations, totalCount } =
    await getAllConversations(filters);

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">Conversations</h1>
          <p className="mt-2 text-[#666]">
            Uploaded, imported, and voice test conversations with evaluation results.
          </p>
        </div>
      </div>

      {conversations.length === 0 && !params.source && !params.passFail && !params.search ? (
        <div className="mt-12 glass-bezel text-center py-12">
          <p className="text-[15px] font-medium text-[#A0A0A0]">No conversations yet</p>
          <p className="mt-1 text-sm text-[#666]">
            Upload audio files, import via API, or run voice tests to get started.
          </p>
        </div>
      ) : (
        <UploadedConversationList
          conversations={conversations.map((c) => ({
            ...c,
            createdAt: c.createdAt.toISOString(),
          }))}
          totalCount={totalCount}
        />
      )}
    </div>
  );
}

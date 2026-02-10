import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Upload, FileJson } from "lucide-react";
import { getAllConversations } from "./actions";
import { UploadedConversationList } from "@/components/conversations/uploaded-conversation-list";

export default async function ConversationsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  const params = await searchParams;

  const filters = {
    source: (params.source as "all" | "upload" | "import") ?? "all",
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
          <h1 className="text-3xl font-bold tracking-tight">Conversations</h1>
          <p className="mt-2 text-muted-foreground">
            Uploaded and imported conversations with evaluation results.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/conversations/import-livekit">
              <FileJson className="mr-2 h-4 w-4" />
              Import LiveKit
            </Link>
          </Button>
          <Button asChild>
            <Link href="/conversations/upload">
              <Upload className="mr-2 h-4 w-4" />
              Upload Audio
            </Link>
          </Button>
        </div>
      </div>

      {conversations.length === 0 && !params.source && !params.passFail && !params.search ? (
        <div className="mt-12 flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
          <p className="text-lg font-medium">No conversations yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload an audio recording or import conversations via the API.
          </p>
          <Button asChild className="mt-4">
            <Link href="/conversations/upload">
              <Upload className="mr-2 h-4 w-4" />
              Upload Audio
            </Link>
          </Button>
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

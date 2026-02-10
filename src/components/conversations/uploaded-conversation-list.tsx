"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  ConversationFilters,
  defaultFilters,
  type FilterState,
} from "./conversation-filters";

interface ConversationItem {
  id: string;
  source: "upload" | "import" | "livekit";
  fileName: string | null;
  agentName: string | null;
  durationMs: number | null;
  overallScore: number | null;
  passFail: boolean | null;
  turnCount: number;
  createdAt: string; // ISO string for serialization
  audioUploadId: string | null;
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function UploadedConversationList({
  conversations,
  totalCount,
}: {
  conversations: ConversationItem[];
  totalCount: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Derive current filters from URL search params
  const filters: FilterState = {
    search: searchParams.get("search") ?? "",
    passFail: (searchParams.get("passFail") as FilterState["passFail"]) ?? "all",
    scoreMin: searchParams.get("scoreMin") ?? "",
    scoreMax: searchParams.get("scoreMax") ?? "",
    scenario: "all",
    source: (searchParams.get("source") as FilterState["source"]) ?? "all",
  };

  const handleFilterChange = useCallback(
    (newFilters: FilterState) => {
      const params = new URLSearchParams();
      if (newFilters.source !== "all") params.set("source", newFilters.source);
      if (newFilters.passFail !== "all") params.set("passFail", newFilters.passFail);
      if (newFilters.scoreMin !== "") params.set("scoreMin", newFilters.scoreMin);
      if (newFilters.scoreMax !== "") params.set("scoreMax", newFilters.scoreMax);
      if (newFilters.search !== "") params.set("search", newFilters.search);
      const qs = params.toString();
      router.push(qs ? `/conversations?${qs}` : "/conversations");
    },
    [router]
  );

  return (
    <div className="mt-6 space-y-4">
      <div className="flex items-center justify-between">
        <ConversationFilters
          filters={filters}
          onChange={handleFilterChange}
          showScenarioFilter={false}
          showSearch={true}
          showSourceFilter={true}
        />
        <span className="text-sm text-muted-foreground">
          {conversations.length} result{conversations.length !== 1 ? "s" : ""}
        </span>
      </div>

      {conversations.length === 0 ? (
        <p className="text-center text-muted-foreground py-12">
          No conversations match the current filters.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {conversations.map((convo) => (
            <Link
              key={convo.id}
              href={`/conversations/${convo.id}`}
              className="block"
            >
              <Card className="transition-colors hover:bg-muted/50">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sm truncate max-w-[60%]">
                      {convo.source === "import"
                        ? (convo.agentName ?? "Imported")
                        : convo.source === "livekit"
                          ? (convo.agentName ?? "Voice Test")
                          : (convo.fileName ?? "Unknown")}
                    </span>
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                      {convo.source === "import"
                        ? "API"
                        : convo.source === "livekit"
                          ? "Voice"
                          : "Audio"}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-2">
                    {convo.overallScore !== null && (
                      <Badge
                        variant={
                          convo.overallScore >= 7
                            ? "default"
                            : convo.overallScore >= 4
                              ? "secondary"
                              : "destructive"
                        }
                      >
                        {convo.overallScore.toFixed(1)} / 10
                      </Badge>
                    )}
                    {convo.passFail !== null && (
                      <Badge
                        variant={convo.passFail ? "default" : "destructive"}
                      >
                        {convo.passFail ? "PASS" : "FAIL"}
                      </Badge>
                    )}
                    <span className="text-xs text-muted-foreground ml-auto">
                      {convo.turnCount} turns
                    </span>
                  </div>

                  <div className="text-xs text-muted-foreground">
                    {formatDate(convo.createdAt)}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

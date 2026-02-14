import { cn } from "@/lib/utils";

interface TranscriptTurn {
  role: "caller" | "agent";
  content: string;
  timestamp?: string;
}

export function TranscriptViewer({
  transcript,
}: {
  transcript: TranscriptTurn[];
}) {
  return (
    <div className="space-y-3 py-2">
      {transcript.map((turn, i) => {
        const isAgent = turn.role === "agent";

        return (
          <div
            key={i}
            className={cn(
              "flex flex-col",
              isAgent ? "items-end" : "items-start"
            )}
          >
            <span
              className={cn(
                "text-[10px] font-semibold uppercase tracking-wider mb-1 px-1",
                isAgent ? "text-[#6da39e]" : "text-[#666]"
              )}
            >
              {isAgent ? "AGENT" : "CALLER"}
            </span>
            <div
              className={cn(
                "max-w-[85%] rounded-2xl px-4 py-2.5",
                isAgent
                  ? "bg-[#6da39e]/15 rounded-br-md"
                  : "bg-white/[0.06] rounded-bl-md"
              )}
            >
              <p
                className={cn(
                  "whitespace-pre-wrap text-[13px] leading-relaxed",
                  isAgent ? "text-[#ccc]" : "text-[#aaa]"
                )}
              >
                {turn.content}
              </p>
            </div>
            {turn.timestamp && (
              <span
                className={cn(
                  "text-[10px] text-[#555] font-mono mt-1 px-1",
                  isAgent ? "text-right" : "text-left"
                )}
              >
                {turn.timestamp}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

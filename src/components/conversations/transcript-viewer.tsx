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
    <div className="divide-y divide-[rgba(255,255,255,0.04)]">
      {transcript.map((turn, i) => (
        <div
          key={i}
          className={cn(
            "flex gap-3 py-3 px-2",
            turn.role === "agent" && "border-l-2 border-[#6da39e]/30"
          )}
        >
          <span
            className={cn(
              "lcd-badge shrink-0 self-start mt-0.5",
              turn.role === "agent"
                ? "!bg-[#6da39e]/15 !text-[#6da39e]"
                : "!bg-[#1d1d20] !text-[#888]"
            )}
          >
            {turn.role === "caller" ? "CALLER" : "AGENT"}
          </span>
          <div className="min-w-0 flex-1">
            <p
              className={cn(
                "whitespace-pre-wrap text-sm leading-relaxed",
                turn.role === "agent" ? "text-[#ccc]" : "text-[#999]"
              )}
            >
              {turn.content}
            </p>
            {turn.timestamp && (
              <span className="text-[10px] text-[#555] font-mono mt-1 block">
                {turn.timestamp}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

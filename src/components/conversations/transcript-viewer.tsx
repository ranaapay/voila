import { Card, CardContent } from "@/components/ui/card";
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
    <div className="space-y-4">
      {transcript.map((turn, i) => (
        <div
          key={i}
          className={cn(
            "flex",
            turn.role === "caller" ? "justify-start" : "justify-end"
          )}
        >
          <Card
            className={cn(
              "max-w-[75%]",
              turn.role === "caller"
                ? "bg-muted"
                : "bg-primary text-primary-foreground"
            )}
          >
            <CardContent className="py-3 px-4">
              <div className="mb-1 text-xs font-medium opacity-70">
                {turn.role === "caller" ? "Caller (Simulated)" : "Agent"}
              </div>
              <p className="whitespace-pre-wrap text-sm">{turn.content}</p>
            </CardContent>
          </Card>
        </div>
      ))}
    </div>
  );
}

import type { TurnTelemetry } from "@/db/schema/voice-telemetry";
import { cn } from "@/lib/utils";

interface TimelineVisualizationProps {
  turns: TurnTelemetry[];
  totalDurationMs: number;
}

export function TimelineVisualization({
  turns,
  totalDurationMs,
}: TimelineVisualizationProps) {
  if (totalDurationMs === 0 || turns.length === 0) {
    return <div className="text-sm text-muted-foreground">No timeline data available.</div>;
  }

  const totalSeconds = (totalDurationMs / 1000).toFixed(1);

  return (
    <div className="space-y-3">
      <div className="relative h-8 w-full rounded-md bg-muted overflow-hidden">
        {turns.map((turn) => {
          const left = (turn.vadStartMs / totalDurationMs) * 100;
          const width =
            ((turn.vadEndMs - turn.vadStartMs) / totalDurationMs) * 100;

          return (
            <div
              key={turn.turnIndex}
              className={cn(
                "absolute top-0 h-full",
                turn.speaker === "caller" ? "bg-blue-500" : "bg-green-500"
              )}
              style={{
                left: `${left}%`,
                width: `${Math.max(width, 0.5)}%`,
              }}
              title={`Turn ${turn.turnIndex}: ${turn.speaker} (${Math.round(turn.vadStartMs)}ms - ${Math.round(turn.vadEndMs)}ms)`}
            />
          );
        })}
      </div>

      {/* Time markers */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>0s</span>
        <span>{totalSeconds}s</span>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs">
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded-sm bg-blue-500" />
          <span className="text-muted-foreground">Caller</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded-sm bg-green-500" />
          <span className="text-muted-foreground">Agent</span>
        </div>
      </div>
    </div>
  );
}

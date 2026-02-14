import type { TurnTelemetry } from "@/db/schema/voice-telemetry";
import { cn } from "@/lib/utils";
import { SectionHeading } from "@/components/hardware/section-heading";

interface TimelineVisualizationProps {
  turns: TurnTelemetry[];
  totalDurationMs: number;
  bare?: boolean;
}

export function TimelineVisualization({
  turns,
  totalDurationMs,
  bare,
}: TimelineVisualizationProps) {
  if (totalDurationMs === 0 || turns.length === 0) {
    return (
      <div className="text-[11px] text-[#555]">No timeline data available.</div>
    );
  }

  const tickCount = 5;
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) =>
    ((totalDurationMs / 1000 / tickCount) * i).toFixed(1)
  );

  const content = (
    <>
      {/* Bar visualization */}
      <div className="relative h-8 w-full rounded-md bg-[rgba(255,255,255,0.03)] overflow-hidden">
        {turns.map((turn) => {
          const left = (turn.vadStartMs / totalDurationMs) * 100;
          const width =
            ((turn.vadEndMs - turn.vadStartMs) / totalDurationMs) * 100;

          return (
            <div
              key={turn.turnIndex}
              className={cn(
                "absolute top-0 h-full",
                turn.speaker === "caller"
                  ? "bg-blue-500/70"
                  : "bg-green-500/70"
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

      {/* Tick marks */}
      <div className="flex items-center justify-between">
        {ticks.map((tick, i) => (
          <span key={i} className="font-mono text-[10px] text-[#555]">
            {tick}s
          </span>
        ))}
      </div>

      {/* Legend with LED dots */}
      <div className="flex items-center gap-4 text-[10px]">
        <div className="flex items-center gap-1.5">
          <div className="led led-active !bg-blue-500" style={{ boxShadow: "0 0 8px rgba(59, 130, 246, 0.6)" }} />
          <span className="text-[#666] font-semibold tracking-[0.5px]">CALLER</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="led led-active" />
          <span className="text-[#666] font-semibold tracking-[0.5px]">AGENT</span>
        </div>
      </div>
    </>
  );

  if (bare) {
    return <div className="space-y-3">{content}</div>;
  }

  return (
    <div className="glass-bezel space-y-3">
      <SectionHeading className="!mb-0">Timeline</SectionHeading>
      {content}
    </div>
  );
}

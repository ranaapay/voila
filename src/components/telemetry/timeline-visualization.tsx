import type { TurnTelemetry } from "@/db/schema/voice-telemetry";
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
      {/* Tick marks */}
      <div className="flex items-center justify-between">
        {ticks.map((tick, i) => (
          <span key={i} className="font-mono text-[10px] text-[#555]">
            {tick}s
          </span>
        ))}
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

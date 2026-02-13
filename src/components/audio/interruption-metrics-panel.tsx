"use client";

import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { LedIndicator } from "@/components/hardware/led-indicator";
import { LcdStrip } from "@/components/hardware/lcd-strip";
import { SectionHeading } from "@/components/hardware/section-heading";
import type { AudioFeatures } from "@/lib/audio/features";
import type { LedStatus } from "@/lib/utils";

interface InterruptionMetricsPanelProps {
  audioFeatures: AudioFeatures;
  turnTakingScore?: number;
}

function getInterruptionSeverity(rate: number): {
  label: string;
  ledStatus: LedStatus;
} {
  if (rate <= 0.1) return { label: "Excellent", ledStatus: "completed" };
  if (rate <= 0.25) return { label: "Good", ledStatus: "completed" };
  if (rate <= 0.5) return { label: "Fair", ledStatus: "active" };
  if (rate <= 0.75) return { label: "Poor", ledStatus: "failed" };
  return { label: "Critical", ledStatus: "failed" };
}

export function InterruptionMetricsPanel({
  audioFeatures,
  turnTakingScore,
}: InterruptionMetricsPanelProps) {
  const agentInterruptionRate = audioFeatures.agentInterruptionRate;
  const severity = getInterruptionSeverity(agentInterruptionRate);

  const getExpectedScoreRange = (rate: number) => {
    if (rate <= 0.1) return "9-10";
    if (rate <= 0.25) return "7-8";
    if (rate <= 0.5) return "5-6";
    if (rate <= 0.75) return "3-4";
    return "1-2";
  };

  return (
    <div className="glass-bezel space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <SectionHeading className="!mb-0">Interruption Analysis</SectionHeading>
        <LedIndicator status={severity.ledStatus} label={severity.label} />
      </div>

      {/* Agent Interruption Rate - Primary Metric */}
      <div className="space-y-3">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#666]">
              Agent Interruption Rate
            </p>
            <p className="text-[10px] text-[#555]">
              How often the agent was cut off mid-response
            </p>
          </div>
          <div className="text-right">
            <p className="hw-stat-value !text-[36px]">
              {(agentInterruptionRate * 100).toFixed(0)}
              <span className="text-[16px] text-[#666] font-normal">%</span>
            </p>
            <span className="lcd-badge text-[10px]">
              {audioFeatures.agentInterruptedCount} of {audioFeatures.turnCount} turns
            </span>
          </div>
        </div>
        <Progress
          value={agentInterruptionRate * 100}
          className="h-2.5 bg-[rgba(255,255,255,0.06)]"
          indicatorClassName={
            agentInterruptionRate > 0.75
              ? "bg-red-500"
              : agentInterruptionRate > 0.5
                ? "bg-orange-500"
                : agentInterruptionRate > 0.25
                  ? "bg-yellow-500"
                  : "bg-green-500"
          }
        />
        <div className="flex justify-between text-[10px] text-[#555] font-mono">
          <span>0%</span>
          <span>25%</span>
          <span>50%</span>
          <span>75%</span>
          <span>100%</span>
        </div>
      </div>

      {/* Turn-Taking Quality Score */}
      {turnTakingScore !== undefined && (
        <div className="lcd-strip">
          <div>
            <span className="lcd-strip-label">Turn-Taking Quality</span>
            <span className="block text-[10px] text-[#555] mt-0.5">
              Expected: {getExpectedScoreRange(agentInterruptionRate)}
            </span>
          </div>
          <span
            className={cn(
              "text-[16px] font-semibold tabular-nums",
              turnTakingScore >= 7 ? "text-green-500" : "text-red-500"
            )}
          >
            {turnTakingScore}
            <span className="text-[#555] text-[11px] font-normal"> / 10</span>
          </span>
        </div>
      )}

      {/* Detailed Breakdown */}
      <div className="grid grid-cols-2 gap-1.5">
        <LcdStrip
          label="Total Interruptions"
          value={String(audioFeatures.totalInterruptions)}
        />
        <LcdStrip
          label="Overall Rate"
          value={`${(audioFeatures.interruptionRate * 100).toFixed(0)}%`}
        />
        <div className="lcd-strip">
          <span className="lcd-strip-label">Agent Interrupted</span>
          <span className="text-red-400 font-semibold">
            {audioFeatures.agentInterruptedCount}x
          </span>
        </div>
        <div className="lcd-strip">
          <span className="lcd-strip-label">Caller Interrupted</span>
          <span className="text-blue-400 font-semibold">
            {audioFeatures.callerInterruptedCount}x
          </span>
        </div>
        <LcdStrip
          label="Overlap Duration"
          value={`${(audioFeatures.overlapDurationMs / 1000).toFixed(1)}s`}
        />
        <LcdStrip
          label="Silence Ratio"
          value={`${(audioFeatures.silenceRatio * 100).toFixed(1)}%`}
        />
      </div>

      {/* Recommendations */}
      {agentInterruptionRate > 0.25 && (
        <div className="glass-bezel !p-4 !rounded-lg">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#A0A0A0] mb-2">
            Recommendations
          </p>
          <ul className="space-y-1 text-[11px] text-[#777]">
            {agentInterruptionRate > 0.75 && (
              <li>
                <span className="text-red-400 font-semibold">Critical:</span>{" "}
                Review VAD sensitivity - agent cannot complete responses
              </li>
            )}
            {agentInterruptionRate > 0.5 && (
              <li>
                Increase end-of-turn silence threshold (200-300ms recommended)
              </li>
            )}
            <li>
              Check if test caller is responding too quickly after silence
              detection
            </li>
            <li>
              Consider adaptive turn-taking based on question vs. statement
              context
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}

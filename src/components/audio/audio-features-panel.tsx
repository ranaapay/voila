import { cn } from "@/lib/utils";
import { LcdStrip } from "@/components/hardware/lcd-strip";
import { SectionHeading } from "@/components/hardware/section-heading";
import type { AudioFeatures } from "@/lib/audio/features";

interface AudioFeaturesPanelProps {
  audioFeatures: AudioFeatures;
}

function latencyColor(ms: number) {
  if (ms < 1000) return "text-green-500";
  if (ms < 2000) return "text-yellow-500";
  return "text-red-500";
}

function interruptionColor(count: number) {
  if (count <= 2) return "text-green-500";
  if (count <= 5) return "text-yellow-500";
  return "text-red-500";
}

export function AudioFeaturesPanel({
  audioFeatures,
}: AudioFeaturesPanelProps) {
  const metrics = [
    {
      label: "Avg Response Latency",
      value: `${Math.round(audioFeatures.avgResponseLatencyMs)}ms`,
      colorClass: latencyColor(audioFeatures.avgResponseLatencyMs),
    },
    {
      label: "Speech Rate",
      value: `${audioFeatures.avgSpeechRate} WPM`,
    },
    {
      label: "Silence Ratio",
      value: `${(audioFeatures.silenceRatio * 100).toFixed(1)}%`,
    },
    {
      label: "Overlap Duration",
      value: `${audioFeatures.overlapDurationMs}ms`,
    },
    {
      label: "Turn Count",
      value: String(audioFeatures.turnCount),
    },
    {
      label: "Avg Turn Duration",
      value: `${audioFeatures.avgTurnDurationMs}ms`,
    },
    {
      label: "Total Interruptions",
      value: String(audioFeatures.totalInterruptions),
      colorClass: interruptionColor(audioFeatures.totalInterruptions),
    },
    {
      label: "Agent Interrupted",
      value: `${audioFeatures.agentInterruptedCount}x`,
    },
    {
      label: "Avg Confidence",
      value: `${(audioFeatures.averageConfidence * 100).toFixed(1)}%`,
    },
    {
      label: "Low Confidence Ratio",
      value: `${(audioFeatures.lowConfidenceWordRatio * 100).toFixed(1)}%`,
    },
    {
      label: "Agent Confidence",
      value: `${(audioFeatures.agentConfidence * 100).toFixed(1)}%`,
    },
    {
      label: "Caller Confidence",
      value: `${(audioFeatures.callerConfidence * 100).toFixed(1)}%`,
    },
  ];

  return (
    <div className="space-y-4">
      <SectionHeading>Audio Analysis</SectionHeading>
      <div className="grid grid-cols-2 gap-1.5">
        {metrics.map((metric) =>
          metric.colorClass ? (
            <div key={metric.label} className="lcd-strip">
              <span className="lcd-strip-label">{metric.label}</span>
              <span className={cn("font-semibold", metric.colorClass)}>
                {metric.value}
              </span>
            </div>
          ) : (
            <LcdStrip
              key={metric.label}
              label={metric.label}
              value={metric.value}
            />
          )
        )}
      </div>
    </div>
  );
}

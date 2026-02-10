import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { AudioFeatures } from "@/lib/audio/features";

interface AudioFeaturesPanelProps {
  audioFeatures: AudioFeatures;
}

function getLatencyVariant(ms: number) {
  if (ms < 1000) return "default";
  if (ms < 2000) return "secondary";
  return "destructive";
}

export function AudioFeaturesPanel({
  audioFeatures,
}: AudioFeaturesPanelProps) {
  const metrics = [
    {
      label: "Avg Response Latency",
      value: `${Math.round(audioFeatures.avgResponseLatencyMs)}ms`,
      badge: true,
      variant: getLatencyVariant(audioFeatures.avgResponseLatencyMs),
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
      badge: true,
      variant: audioFeatures.totalInterruptions > 5 ? "destructive" : audioFeatures.totalInterruptions > 2 ? "secondary" : "default",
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
    <Card>
      <CardHeader>
        <CardTitle>Audio Analysis</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="space-y-1">
              <p className="text-xs text-muted-foreground">{metric.label}</p>
              {metric.badge ? (
                <Badge
                  variant={
                    metric.variant as "default" | "secondary" | "destructive"
                  }
                >
                  {metric.value}
                </Badge>
              ) : (
                <p className="text-sm font-medium">{metric.value}</p>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

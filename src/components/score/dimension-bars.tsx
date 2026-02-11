"use client";

import { Progress } from "@/components/ui/progress";

interface DimensionBarsProps {
  dimensions: {
    speed: number;
    understanding: number;
    naturalness: number;
    taskSuccess: number;
    errorRecovery: number;
    languageQuality: number;
    empathy: number;
  };
}

const dimensionConfig = [
  { key: "speed" as const, label: "Speed", weight: "10%" },
  { key: "understanding" as const, label: "Understanding", weight: "15%" },
  { key: "naturalness" as const, label: "Naturalness", weight: "15%" },
  { key: "taskSuccess" as const, label: "Task Success", weight: "30%" },
  { key: "errorRecovery" as const, label: "Error Recovery", weight: "10%" },
  { key: "languageQuality" as const, label: "Language", weight: "10%" },
  { key: "empathy" as const, label: "Empathy", weight: "10%" },
];

export function DimensionBars({ dimensions }: DimensionBarsProps) {
  return (
    <div className="space-y-3">
      {dimensionConfig.map(({ key, label, weight }) => (
        <div key={key} className="space-y-1">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              {label}{" "}
              <span className="text-xs text-muted-foreground/60">
                ({weight})
              </span>
            </span>
            <span className="font-medium tabular-nums">
              {dimensions[key].toFixed(1)}
            </span>
          </div>
          <Progress value={dimensions[key] * 10} />
        </div>
      ))}
    </div>
  );
}

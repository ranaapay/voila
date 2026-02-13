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
  { key: "taskSuccess" as const, label: "Task Success", weight: "30%" },
  { key: "understanding" as const, label: "Understanding", weight: "15%" },
  { key: "naturalness" as const, label: "Naturalness", weight: "15%" },
  { key: "errorRecovery" as const, label: "Error Recovery", weight: "10%" },
  { key: "languageQuality" as const, label: "Language", weight: "10%" },
  { key: "empathy" as const, label: "Empathy", weight: "10%" },
  { key: "speed" as const, label: "Speed", weight: "10%" },
];

function barColor(value: number) {
  if (value >= 80) return "bg-[#6da39e]";
  if (value >= 60) return "bg-[#a09d6d]";
  return "bg-[#a06d6d]";
}

export function DimensionBars({ dimensions }: DimensionBarsProps) {
  return (
    <div className="space-y-2.5">
      {dimensionConfig.map(({ key, label, weight }) => {
        const value = Math.round(dimensions[key]);
        return (
          <div key={key} className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[#A0A0A0] uppercase tracking-wider">
                {label}{" "}
                <span className="text-[#555]">({weight})</span>
              </span>
              <span className="text-[13px] font-medium tabular-nums text-[#D4D4D8]">
                {value}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[rgba(255,255,255,0.06)]">
              <div
                className={`h-full rounded-full ${barColor(value)}`}
                style={{ width: `${value}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

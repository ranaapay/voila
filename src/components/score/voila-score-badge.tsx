import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";

interface VoilaScoreBadgeProps {
  score: number;
  grade: string;
  size?: "sm" | "md" | "lg";
}

const gradeColors: Record<string, string> = {
  "A+": "bg-green-500 text-white",
  A: "bg-green-400 text-white",
  B: "bg-blue-500 text-white",
  C: "bg-yellow-500 text-white",
  D: "bg-orange-500 text-white",
  F: "bg-red-500 text-white",
};

const sizeStyles = {
  sm: { score: "text-2xl", grade: "text-xs px-2 py-0.5" },
  md: { score: "text-4xl", grade: "text-sm px-3 py-1" },
  lg: { score: "text-6xl", grade: "text-base px-4 py-1.5" },
};

export function VoilaScoreBadge({
  score,
  grade,
  size = "md",
}: VoilaScoreBadgeProps) {
  const styles = sizeStyles[size];
  const colorClass = gradeColors[grade] ?? "bg-muted text-muted-foreground";

  return (
    <Card>
      <CardContent className="flex items-center justify-center gap-4">
        <span className={cn("font-bold tabular-nums", styles.score)}>
          {score.toFixed(1)}
        </span>
        <span
          className={cn(
            "rounded-full font-semibold shrink-0",
            styles.grade,
            colorClass
          )}
        >
          {grade}
        </span>
      </CardContent>
    </Card>
  );
}

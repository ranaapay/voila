import { cn } from "@/lib/utils";

interface VoilaScoreBadgeProps {
  score: number;
  grade: string;
  size?: "sm" | "md" | "lg";
}

const sizeStyles = {
  sm: "text-[20px] !px-5 !py-2 gap-2",
  md: "text-[28px] !px-8 !py-3 gap-3",
  lg: "text-[36px] !px-10 !py-4 gap-3",
};

export function VoilaScoreBadge({
  score,
  grade,
  size = "md",
}: VoilaScoreBadgeProps) {
  return (
    <div className={cn("lcd-panel inline-flex items-center shrink-0", sizeStyles[size])}>
      <span className="relative z-[2] font-light tabular-nums text-lcd-ink leading-[1]">
        {score}
      </span>
      <span className="relative z-[2] bg-[rgba(0,0,0,0.2)] text-lcd-ink font-bold text-[0.45em] leading-[1] uppercase tracking-wide px-[0.4em] py-[0.25em] rounded-sm">
        {grade}
      </span>
    </div>
  );
}

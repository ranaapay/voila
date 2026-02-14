import { cn } from "@/lib/utils";
import type { LedStatus } from "@/lib/utils";

interface LedIndicatorProps {
  status: LedStatus;
  label?: string;
  className?: string;
}

const statusStyles: Record<LedStatus, string> = {
  pending: "led",
  running: "led led-active led-pulse",
  completed: "led led-teal",
  failed: "led led-red",
  active: "led led-active",
  inactive: "led",
  connecting: "led led-amber led-pulse",
};

export function LedIndicator({ status, label, className }: LedIndicatorProps) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className={statusStyles[status]} />
      {label && (
        <span className="text-[10px] font-semibold tracking-[0.5px] text-[#666]">
          {label}
        </span>
      )}
    </div>
  );
}

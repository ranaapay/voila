import { cn } from "@/lib/utils";

interface LcdPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export function LcdPanel({ children, className, ...props }: LcdPanelProps) {
  return (
    <div className={cn("lcd-panel", className)} {...props}>
      <div className="relative z-[2]">{children}</div>
    </div>
  );
}

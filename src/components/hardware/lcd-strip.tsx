import { cn } from "@/lib/utils";

interface LcdStripProps extends React.HTMLAttributes<HTMLDivElement> {
  label: string;
  value: string;
}

export function LcdStrip({ label, value, className, ...props }: LcdStripProps) {
  return (
    <div className={cn("lcd-strip", className)} {...props}>
      <span className="lcd-strip-label">{label}</span>
      <span>{value}</span>
    </div>
  );
}

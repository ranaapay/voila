import { cn } from "@/lib/utils";
import { SectionHeading } from "@/components/hardware/section-heading";

interface LatencyCardProps {
  avgMs: number;
  p50Ms: number;
  p95Ms: number;
  maxMs: number;
}

function latencyColor(ms: number) {
  if (ms < 1000) return "text-green-500";
  if (ms < 2000) return "text-yellow-500";
  return "text-red-500";
}

export function LatencyCard({ avgMs, p50Ms, p95Ms, maxMs }: LatencyCardProps) {
  const metrics = [
    { label: "Avg Response", value: avgMs },
    { label: "P50 Response", value: p50Ms },
    { label: "P95 Response", value: p95Ms },
    { label: "Max Response", value: maxMs },
  ];

  return (
    <div className="space-y-3">
      <SectionHeading>Response Latency</SectionHeading>
      <div className="grid grid-cols-2 gap-1.5">
        {metrics.map((metric) => (
          <div key={metric.label} className="lcd-strip">
            <span className="lcd-strip-label">{metric.label}</span>
            <span className={cn("font-semibold tabular-nums", latencyColor(metric.value))}>
              {Math.round(metric.value)}ms
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface LatencyCardProps {
  avgMs: number;
  p50Ms: number;
  p95Ms: number;
  maxMs: number;
}

function getLatencyVariant(ms: number) {
  if (ms < 1000) return "default";
  if (ms < 2000) return "secondary";
  return "destructive";
}

export function LatencyCard({ avgMs, p50Ms, p95Ms, maxMs }: LatencyCardProps) {
  const metrics = [
    { label: "Avg Response", value: avgMs },
    { label: "P50 Response", value: p50Ms },
    { label: "P95 Response", value: p95Ms },
    { label: "Max Response", value: maxMs },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Response Latency</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="space-y-1">
              <p className="text-xs text-muted-foreground">{metric.label}</p>
              <Badge variant={getLatencyVariant(metric.value)}>
                {Math.round(metric.value)}ms
              </Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

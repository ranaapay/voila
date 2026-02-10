import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Play } from "lucide-react";

interface RunCardProps {
  run: {
    id: string;
    name: string;
    status: string;
    agentName: string | null;
    totalConversations: number;
    completedConversations: number;
    aggregateScore: number | null;
    totalCostCents: number;
    createdAt: Date | null;
  };
}

export function RunCard({ run }: RunCardProps) {
  const statusVariant =
    run.status === "completed"
      ? "default"
      : run.status === "failed"
        ? "destructive"
        : "secondary";

  return (
    <Link href={`/runs/${run.id}`}>
      <Card className="hover:border-primary/50 transition-colors cursor-pointer">
        <CardHeader className="flex flex-row items-center gap-3">
          <Play className="h-8 w-8 text-muted-foreground" />
          <div className="flex-1">
            <CardTitle className="text-lg">{run.name}</CardTitle>
            {run.agentName && (
              <CardDescription>Agent: {run.agentName}</CardDescription>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Badge variant={statusVariant}>{run.status}</Badge>
            <Badge variant="outline">
              {run.completedConversations}/{run.totalConversations} convos
            </Badge>
            {run.aggregateScore !== null && (
              <Badge
                variant={run.aggregateScore >= 6 ? "default" : "destructive"}
              >
                Score: {run.aggregateScore.toFixed(1)}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

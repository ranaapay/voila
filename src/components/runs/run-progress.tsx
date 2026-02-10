"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter } from "next/navigation";

interface RunProgress {
  status: string;
  completedConversations: number;
  totalConversations: number;
  aggregateScore: number | null;
  totalTokensUsed: number;
  totalCostCents: number;
}

export function RunProgress({ runId }: { runId: string }) {
  const [progress, setProgress] = useState<RunProgress | null>(null);
  const router = useRouter();

  useEffect(() => {
    const interval = setInterval(poll, 2000);
    poll();

    async function poll() {
      try {
        const res = await fetch(`/api/runs/${runId}/progress`);
        const data = await res.json();
        setProgress(data);

        if (data.status === "completed" || data.status === "failed") {
          clearInterval(interval);
          router.refresh();
        }
      } catch {
        // ignore polling errors
      }
    }

    return () => clearInterval(interval);
  }, [runId, router]);

  if (!progress) return null;

  const pct =
    progress.totalConversations > 0
      ? Math.round(
          (progress.completedConversations / progress.totalConversations) * 100
        )
      : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Execution Progress</span>
          <Badge
            variant={
              progress.status === "completed"
                ? "default"
                : progress.status === "failed"
                  ? "destructive"
                  : "secondary"
            }
          >
            {progress.status}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span>
                {progress.completedConversations} /{" "}
                {progress.totalConversations} conversations
              </span>
              <span>{pct}%</span>
            </div>
            <div className="h-2 rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {progress.status === "running" && (
            <p className="text-sm text-muted-foreground animate-pulse">
              Running simulations and evaluations...
            </p>
          )}

          {progress.aggregateScore !== null && (
            <p className="text-sm">
              Aggregate Score:{" "}
              <span className="font-bold">
                {progress.aggregateScore.toFixed(1)} / 10
              </span>
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

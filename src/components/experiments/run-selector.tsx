"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";

interface CompletedRun {
  id: string;
  name: string;
  agentName: string | null;
  aggregateScore: number | null;
  createdAt: Date | null;
}

export function RunSelector({ runs }: { runs: CompletedRun[] }) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  function toggleRun(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label>Select Completed Runs</Label>
        <span className="text-sm text-muted-foreground">
          {selectedIds.size} selected
        </span>
      </div>

      {selectedIds.size < 2 && selectedIds.size > 0 && (
        <p className="text-sm text-amber-600">
          Select at least 2 runs to compare.
        </p>
      )}

      <div className="space-y-2 max-h-80 overflow-y-auto">
        {runs.map((run) => (
          <Card
            key={run.id}
            className={
              selectedIds.has(run.id) ? "border-primary" : ""
            }
          >
            <CardContent className="flex items-start gap-3 py-3">
              <input
                type="checkbox"
                name="runIds"
                value={run.id}
                checked={selectedIds.has(run.id)}
                onChange={() => toggleRun(run.id)}
                className="mt-1 h-4 w-4 rounded border-gray-300"
              />
              <div className="flex-1">
                <p className="font-medium">{run.name}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {run.agentName && (
                    <Badge variant="secondary" className="text-xs">
                      {run.agentName}
                    </Badge>
                  )}
                  {run.aggregateScore !== null && (
                    <Badge
                      variant={run.aggregateScore >= 6 ? "default" : "destructive"}
                      className="text-xs"
                    >
                      Score: {run.aggregateScore.toFixed(1)}
                    </Badge>
                  )}
                  {run.createdAt && (
                    <Badge variant="outline" className="text-xs">
                      {new Date(run.createdAt).toLocaleDateString()}
                    </Badge>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {runs.length === 0 && (
          <p className="py-4 text-center text-sm text-muted-foreground">
            No completed runs available. Run some test runs first.
          </p>
        )}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";

interface Scenario {
  id: string;
  name: string;
  description: string | null;
  goal: string;
  tags: string[] | null;
}

export function ScenarioSelector({ scenarios }: { scenarios: Scenario[] }) {
  const [search, setSearch] = useState("");

  const filtered = scenarios.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.goal.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div>
        <Label>Search Scenarios</Label>
        <Input
          placeholder="Filter by name or goal..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="mt-1"
        />
      </div>

      <div className="space-y-2 max-h-80 overflow-y-auto">
        {filtered.map((scenario) => (
          <Card key={scenario.id}>
            <CardContent className="flex items-start gap-3 py-3">
              <input
                type="checkbox"
                name="scenarioIds"
                value={scenario.id}
                className="mt-1 h-4 w-4 rounded border-gray-300"
              />
              <div className="flex-1">
                <p className="font-medium">{scenario.name}</p>
                <p className="text-sm text-muted-foreground line-clamp-1">
                  {scenario.goal}
                </p>
                {scenario.tags && scenario.tags.length > 0 && (
                  <div className="mt-1 flex gap-1">
                    {scenario.tags.map((tag, tagIndex) => (
                      <Badge key={`${scenario.id}-${tag}-${tagIndex}`} variant="secondary" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
        {filtered.length === 0 && (
          <p className="py-4 text-center text-sm text-muted-foreground">
            No scenarios match your search.
          </p>
        )}
      </div>
    </div>
  );
}

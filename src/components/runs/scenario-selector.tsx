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
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const filtered = scenarios.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.goal.toLowerCase().includes(search.toLowerCase())
  );

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((s) => selected.has(s.id));

  function toggleAll() {
    if (allFilteredSelected) {
      const next = new Set(selected);
      for (const s of filtered) next.delete(s.id);
      setSelected(next);
    } else {
      const next = new Set(selected);
      for (const s of filtered) next.add(s.id);
      setSelected(next);
    }
  }

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-3">
        <div className="flex-1">
          <Label>Search Scenarios</Label>
          <Input
            placeholder="Filter by name or goal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mt-1"
          />
        </div>
        <button
          type="button"
          onClick={toggleAll}
          className="text-sm text-blue-600 hover:underline whitespace-nowrap pb-2"
        >
          {allFilteredSelected ? "Deselect All" : "Select All"}
        </button>
      </div>

      {selected.size === 0 && (
        <p className="text-sm text-red-500">
          Select at least one scenario to create a test run.
        </p>
      )}
      {selected.size > 0 && (
        <p className="text-xs text-muted-foreground">
          {selected.size} of {scenarios.length} scenario{scenarios.length !== 1 ? "s" : ""} selected
        </p>
      )}

      {/* Hidden inputs for selected scenarios */}
      {scenarios
        .filter((s) => selected.has(s.id))
        .map((s) => (
          <input key={s.id} type="hidden" name="scenarioIds" value={s.id} />
        ))}

      <div className="space-y-2 max-h-80 overflow-y-auto">
        {filtered.map((scenario) => (
          <Card
            key={scenario.id}
            className={`cursor-pointer transition-colors ${
              selected.has(scenario.id)
                ? "border-blue-500/50 bg-blue-500/5"
                : ""
            }`}
            onClick={() => toggle(scenario.id)}
          >
            <CardContent className="flex items-start gap-3 py-3">
              <input
                type="checkbox"
                checked={selected.has(scenario.id)}
                onChange={() => toggle(scenario.id)}
                className="mt-1 h-4 w-4 rounded border-gray-300"
                onClick={(e) => e.stopPropagation()}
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

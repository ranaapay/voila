"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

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
    <div className="space-y-3">
      <div className="flex items-end gap-3">
        <div className="flex-1">
          <Input
            placeholder="Filter by name or goal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button
          type="button"
          onClick={toggleAll}
          className="text-xs font-medium text-[#A0A0A0] hover:text-[#D4D4D8] whitespace-nowrap pb-2.5 transition-colors"
        >
          {allFilteredSelected ? "Deselect All" : "Select All"}
        </button>
      </div>

      <div className="flex items-center justify-between">
        {selected.size === 0 ? (
          <p className="text-xs text-[#666]">
            Select at least one scenario
          </p>
        ) : (
          <p className="text-xs text-[#A0A0A0]">
            {selected.size} of {scenarios.length} selected
          </p>
        )}
      </div>

      {/* Hidden inputs for selected scenarios */}
      {scenarios
        .filter((s) => selected.has(s.id))
        .map((s) => (
          <input key={s.id} type="hidden" name="scenarioIds" value={s.id} />
        ))}

      <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
        {filtered.map((scenario) => (
          <div
            key={scenario.id}
            className={`rack-module cursor-pointer !rounded-lg ${
              selected.has(scenario.id)
                ? "!border-[rgba(255,255,255,0.2)] !bg-[#1e1e21]"
                : ""
            }`}
            onClick={() => toggle(scenario.id)}
          >
            <div className="flex items-start gap-3 p-3">
              <input
                type="checkbox"
                checked={selected.has(scenario.id)}
                onChange={() => toggle(scenario.id)}
                className="mt-0.5 h-3.5 w-3.5 rounded accent-[#D4D4D8]"
                onClick={(e) => e.stopPropagation()}
              />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-medium text-[#E0E0E0]">{scenario.name}</p>
                <p className="text-[12px] text-[#666] line-clamp-1 mt-0.5">
                  {scenario.goal}
                </p>
                {scenario.tags && scenario.tags.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {scenario.tags.map((tag, tagIndex) => (
                      <Badge key={`${scenario.id}-${tag}-${tagIndex}`} variant="secondary" className="text-[10px] px-1.5 py-0">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="py-4 text-center text-xs text-[#555]">
            No scenarios match your search.
          </p>
        )}
      </div>
    </div>
  );
}

"use client";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

export interface FilterState {
  search: string;
  passFail: "all" | "pass" | "fail";
  scoreMin: string;
  scoreMax: string;
  scenario: string;
  source: "all" | "upload" | "import" | "livekit";
}

interface ConversationFiltersProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  scenarioOptions?: { id: string; name: string }[];
  showScenarioFilter?: boolean;
  showSearch?: boolean;
  showSourceFilter?: boolean;
}

export const defaultFilters: FilterState = {
  search: "",
  passFail: "all",
  scoreMin: "",
  scoreMax: "",
  scenario: "all",
  source: "all",
};

export function ConversationFilters({
  filters,
  onChange,
  scenarioOptions,
  showScenarioFilter = true,
  showSearch = false,
  showSourceFilter = false,
}: ConversationFiltersProps) {
  const hasActiveFilters =
    filters.search !== "" ||
    filters.passFail !== "all" ||
    filters.scoreMin !== "" ||
    filters.scoreMax !== "" ||
    filters.scenario !== "all" ||
    filters.source !== "all";

  return (
    <div className="flex flex-wrap items-center gap-3">
      {showSearch && (
        <Input
          placeholder="Search transcripts..."
          value={filters.search}
          onChange={(e) => onChange({ ...filters, search: e.target.value })}
          className="w-48"
        />
      )}

      <Select
        value={filters.passFail}
        onValueChange={(v) =>
          onChange({ ...filters, passFail: v as FilterState["passFail"] })
        }
      >
        <SelectTrigger className="w-32">
          <SelectValue placeholder="Pass/Fail" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All</SelectItem>
          <SelectItem value="pass">Pass</SelectItem>
          <SelectItem value="fail">Fail</SelectItem>
        </SelectContent>
      </Select>

      <div className="flex items-center gap-1.5">
        <Input
          type="number"
          placeholder="Min"
          value={filters.scoreMin}
          onChange={(e) => onChange({ ...filters, scoreMin: e.target.value })}
          className="w-20"
          min={0}
          max={10}
          step={0.1}
        />
        <span className="text-muted-foreground text-sm">-</span>
        <Input
          type="number"
          placeholder="Max"
          value={filters.scoreMax}
          onChange={(e) => onChange({ ...filters, scoreMax: e.target.value })}
          className="w-20"
          min={0}
          max={10}
          step={0.1}
        />
      </div>

      {showSourceFilter && (
        <Select
          value={filters.source}
          onValueChange={(v) =>
            onChange({ ...filters, source: v as FilterState["source"] })
          }
        >
          <SelectTrigger className="w-32">
            <SelectValue placeholder="Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sources</SelectItem>
            <SelectItem value="upload">Uploaded</SelectItem>
            <SelectItem value="import">Imported</SelectItem>
            <SelectItem value="livekit">Voice Test</SelectItem>
          </SelectContent>
        </Select>
      )}

      {showScenarioFilter && scenarioOptions && scenarioOptions.length > 0 && (
        <Select
          value={filters.scenario}
          onValueChange={(v) => onChange({ ...filters, scenario: v })}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Scenario" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All scenarios</SelectItem>
            {scenarioOptions.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {hasActiveFilters && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onChange(defaultFilters)}
        >
          <X className="mr-1 h-3 w-3" />
          Clear
        </Button>
      )}
    </div>
  );
}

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
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

interface RunFiltersProps {
  agentOptions: { id: string; name: string }[];
}

export function RunFilters({ agentOptions }: RunFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const agentId = searchParams.get("agentId") ?? "all";
  const status = searchParams.get("status") ?? "all";
  const dateFrom = searchParams.get("dateFrom") ?? "";
  const dateTo = searchParams.get("dateTo") ?? "";

  const hasActiveFilters =
    agentId !== "all" || status !== "all" || dateFrom !== "" || dateTo !== "";

  const updateFilter = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value === "all" || value === "") {
        params.delete(key);
      } else {
        params.set(key, value);
      }
      const qs = params.toString();
      router.push(qs ? `/runs?${qs}` : "/runs");
    },
    [router, searchParams]
  );

  const clearFilters = useCallback(() => {
    router.push("/runs");
  }, [router]);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Select value={agentId} onValueChange={(v) => updateFilter("agentId", v)}>
        <SelectTrigger className="w-44">
          <SelectValue placeholder="Agent" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All agents</SelectItem>
          {agentOptions.map((a) => (
            <SelectItem key={a.id} value={a.id}>
              {a.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={status} onValueChange={(v) => updateFilter("status", v)}>
        <SelectTrigger className="w-36">
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          <SelectItem value="pending">Pending</SelectItem>
          <SelectItem value="running">Running</SelectItem>
          <SelectItem value="completed">Completed</SelectItem>
          <SelectItem value="failed">Failed</SelectItem>
        </SelectContent>
      </Select>

      <div className="flex items-center gap-1.5">
        <Input
          type="date"
          value={dateFrom}
          onChange={(e) => updateFilter("dateFrom", e.target.value)}
          className="w-36"
          placeholder="From"
        />
        <span className="text-muted-foreground text-sm">-</span>
        <Input
          type="date"
          value={dateTo}
          onChange={(e) => updateFilter("dateTo", e.target.value)}
          className="w-36"
          placeholder="To"
        />
      </div>

      {hasActiveFilters && (
        <Button variant="ghost" size="sm" onClick={clearFilters}>
          <X className="mr-1 h-3 w-3" />
          Clear
        </Button>
      )}
    </div>
  );
}

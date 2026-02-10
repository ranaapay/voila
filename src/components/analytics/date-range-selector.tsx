"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PRESETS = [
  { label: "7d", days: 7 },
  { label: "30d", days: 30 },
  { label: "90d", days: 90 },
  { label: "All", days: 0 },
] as const;

function getActiveDays(startDate?: string, endDate?: string): number {
  if (!startDate) return 30; // default
  const start = new Date(startDate);
  const end = endDate ? new Date(endDate) : new Date();
  const diff = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));

  // Match to nearest preset
  for (const preset of PRESETS) {
    if (preset.days === 0) continue;
    if (Math.abs(diff - preset.days) <= 1) return preset.days;
  }

  // Check if it's "All" (very large range)
  if (diff > 100) return 0;
  return -1; // custom
}

export function DateRangeSelector() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeDays = getActiveDays(
    searchParams.get("startDate") ?? undefined,
    searchParams.get("endDate") ?? undefined
  );

  function handlePreset(days: number) {
    if (days === 0) {
      // "All time" - remove date filters
      router.push("/analytics");
      return;
    }

    const end = new Date();
    const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);

    const params = new URLSearchParams();
    params.set("startDate", start.toISOString().split("T")[0]);
    params.set("endDate", end.toISOString().split("T")[0]);
    router.push(`/analytics?${params.toString()}`);
  }

  return (
    <div className="flex items-center gap-1">
      {PRESETS.map((preset) => (
        <Button
          key={preset.label}
          variant={activeDays === preset.days ? "default" : "outline"}
          size="sm"
          className={cn("h-7 px-2.5 text-xs")}
          onClick={() => handlePreset(preset.days)}
        >
          {preset.label}
        </Button>
      ))}
    </div>
  );
}

"use client";

import { Button } from "@/components/ui/button";
import { Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function StartRunButton({ runId }: { runId: string }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleStart() {
    setLoading(true);
    try {
      await fetch(`/api/runs/${runId}/execute`, { method: "POST" });
      router.refresh();
    } catch (err) {
      console.error("Failed to start run:", err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button onClick={handleStart} disabled={loading}>
      <Play className="mr-2 h-4 w-4" />
      {loading ? "Starting..." : "Start Run"}
    </Button>
  );
}

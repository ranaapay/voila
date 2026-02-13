import { RunCard } from "@/components/runs/run-card";
import { HardwareButton } from "@/components/hardware/hardware-button";
import { getTestRuns } from "./actions";
import { Plus } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function RunsPage() {
  const runs = await getTestRuns();

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">Test Runs</h1>
          <p className="mt-2 text-[#666]">
            View and manage your test runs.
          </p>
        </div>
        <HardwareButton href="/runs/new">
          <Plus className="h-4 w-4" />
          New Run
        </HardwareButton>
      </div>

      {runs.length === 0 ? (
        <div className="mt-12 glass-bezel text-center py-12">
          <p className="text-[15px] font-medium text-[#A0A0A0]">No test runs yet</p>
          <p className="mt-1 text-sm text-[#666]">
            Create agents and scenarios first, then start a test run.
          </p>
          <div className="mt-4 inline-block">
            <HardwareButton href="/runs/new">
              <Plus className="h-4 w-4" />
              Create Test Run
            </HardwareButton>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {runs.map((run) => (
            <RunCard key={run.id} run={run} />
          ))}
        </div>
      )}
    </div>
  );
}

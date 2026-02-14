import { RunCard } from "@/components/runs/run-card";
import { RunFilters } from "@/components/runs/run-filters";
import { Button } from "@/components/ui/button";
import { getTestRuns } from "./actions";
import { getAgents } from "@/app/(dashboard)/agents/actions";
import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

export const dynamic = "force-dynamic";

export default async function RunsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  const params = await searchParams;

  const filters = {
    agentId: params.agentId,
    status: params.status,
    dateFrom: params.dateFrom,
    dateTo: params.dateTo,
  };

  const [runs, agents] = await Promise.all([
    getTestRuns(filters),
    getAgents(),
  ]);

  const agentOptions = agents.map((a) => ({ id: a.id, name: a.name }));

  const hasActiveFilters =
    params.agentId || params.status || params.dateFrom || params.dateTo;

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">Test Runs</h1>
          <p className="mt-2 text-[#666]">
            View and manage your test runs.
          </p>
        </div>
        <Button asChild>
          <Link href="/runs/new">
            <Plus className="h-4 w-4" />
            New Run
          </Link>
        </Button>
      </div>

      <div className="mt-6">
        <Suspense>
          <RunFilters agentOptions={agentOptions} />
        </Suspense>
      </div>

      {runs.length === 0 ? (
        <div className="mt-6 glass-bezel text-center py-12">
          <p className="text-[15px] font-medium text-[#A0A0A0]">
            {hasActiveFilters ? "No runs match your filters" : "No test runs yet"}
          </p>
          <p className="mt-1 text-sm text-[#666]">
            {hasActiveFilters
              ? "Try adjusting your filters to see more results."
              : "Create agents and scenarios first, then start a test run."}
          </p>
          {!hasActiveFilters && (
            <div className="mt-4 inline-block">
              <Button asChild>
                <Link href="/runs/new">
                  <Plus className="h-4 w-4" />
                  Create Test Run
                </Link>
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {runs.map((run) => (
            <RunCard key={run.id} run={run} />
          ))}
        </div>
      )}
    </div>
  );
}

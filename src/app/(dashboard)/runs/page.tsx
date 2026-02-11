import Link from "next/link";
import { Button } from "@/components/ui/button";
import { RunCard } from "@/components/runs/run-card";
import { getTestRuns } from "./actions";
import { Plus } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function RunsPage() {
  const runs = await getTestRuns();

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Test Runs</h1>
          <p className="mt-2 text-muted-foreground">
            View and manage your test runs.
          </p>
        </div>
        <Button asChild>
          <Link href="/runs/new">
            <Plus className="mr-2 h-4 w-4" />
            New Run
          </Link>
        </Button>
      </div>

      {runs.length === 0 ? (
        <div className="mt-12 flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
          <p className="text-lg font-medium">No test runs yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Create agents and scenarios first, then start a test run.
          </p>
          <Button asChild className="mt-4">
            <Link href="/runs/new">
              <Plus className="mr-2 h-4 w-4" />
              Create Test Run
            </Link>
          </Button>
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

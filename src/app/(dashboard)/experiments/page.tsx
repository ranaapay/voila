import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ExperimentCard } from "@/components/experiments/experiment-card";
import { getExperiments } from "./actions";
import { Plus } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ExperimentsPage() {
  const experiments = await getExperiments();

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Experiments</h1>
          <p className="mt-2 text-muted-foreground">
            Compare test runs side by side to analyze performance differences.
          </p>
        </div>
        <Button asChild>
          <Link href="/experiments/new">
            <Plus className="mr-2 h-4 w-4" />
            New Experiment
          </Link>
        </Button>
      </div>

      {experiments.length === 0 ? (
        <div className="mt-12 flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
          <p className="text-lg font-medium">No experiments yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Create one to compare test runs side by side.
          </p>
          <Button asChild className="mt-4">
            <Link href="/experiments/new">
              <Plus className="mr-2 h-4 w-4" />
              New Experiment
            </Link>
          </Button>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {experiments.map((experiment) => (
            <ExperimentCard key={experiment.id} experiment={experiment} />
          ))}
        </div>
      )}
    </div>
  );
}

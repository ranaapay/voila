import { ExperimentCard } from "@/components/experiments/experiment-card";
import { Button } from "@/components/ui/button";
import { getExperiments } from "./actions";
import { Plus } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function ExperimentsPage() {
  const experiments = await getExperiments();

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">Experiments</h1>
          <p className="mt-2 text-[#666]">
            Compare test runs side by side to analyze performance differences.
          </p>
        </div>
        <Button asChild>
          <Link href="/experiments/new">
            <Plus className="h-4 w-4" />
            New Experiment
          </Link>
        </Button>
      </div>

      {experiments.length === 0 ? (
        <div className="mt-12 glass-bezel text-center py-12">
          <p className="text-[15px] font-medium text-[#A0A0A0]">No experiments yet</p>
          <p className="mt-1 text-sm text-[#666]">
            Create one to compare test runs side by side.
          </p>
          <div className="mt-4 inline-block">
            <Button asChild>
              <Link href="/experiments/new">
                <Plus className="h-4 w-4" />
                New Experiment
              </Link>
            </Button>
          </div>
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

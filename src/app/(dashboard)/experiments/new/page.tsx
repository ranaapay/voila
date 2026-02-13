import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RunSelector } from "@/components/experiments/run-selector";
import { getCompletedRuns, createExperiment } from "../actions";

export const dynamic = "force-dynamic";

export default async function NewExperimentPage() {
  const completedRuns = await getCompletedRuns();

  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">Create Experiment</h1>
      <p className="mt-2 mb-6 text-[#666]">
        Select 2 or more completed test runs to compare side by side.
      </p>

      <Card>
        <CardHeader>
          <CardTitle>New Experiment</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createExperiment} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="name">Experiment Name</Label>
              <Input
                id="name"
                name="name"
                placeholder="e.g., GPT-4o vs GPT-4o-mini comparison"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description (optional)</Label>
              <Textarea
                id="description"
                name="description"
                placeholder="Describe what you are comparing..."
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label>Completed Runs</Label>
              {completedRuns.length < 2 ? (
                <p className="text-sm text-muted-foreground">
                  You need at least 2 completed test runs to create an experiment.
                  {completedRuns.length === 0
                    ? " No completed runs found."
                    : " Only 1 completed run found."}
                </p>
              ) : (
                <RunSelector runs={completedRuns} />
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={completedRuns.length < 2}
            >
              Create Experiment
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

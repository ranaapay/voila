import { notFound } from "next/navigation";
import { getExperiment } from "../actions";
import { ComparisonView, type RunData } from "@/components/experiments/comparison-view";
import { DeleteExperimentButton } from "@/components/experiments/delete-experiment-button";

export default async function ExperimentDetailPage({
  params,
}: {
  params: Promise<{ experimentId: string }>;
}) {
  const { experimentId } = await params;
  const experiment = await getExperiment(experimentId);

  if (!experiment) {
    notFound();
  }

  // Process raw data into the format ComparisonView expects
  const scenarioNames = new Map<string, string>();
  const allScenarioIds = new Set<string>();

  const runs: RunData[] = experiment.experimentRuns.map((er) => {
    const testRun = er.testRun;
    const agent = testRun.agent;

    let totalTokens = 0;
    let totalCost = 0;
    let passed = 0;
    let total = 0;

    const scenarioMap = new Map<
      string,
      {
        scenarioName: string;
        score: number | null;
        passFail: boolean | null;
        metrics: { name: string; score: number; maxScore: number; reasoning: string | null }[];
      }
    >();

    for (const convo of testRun.conversations) {
      totalTokens += convo.tokensUsed;
      totalCost += convo.costCents;
      total += 1;

      const scenarioId = convo.scenarioId ?? "unknown";
      const scenarioName = convo.scenario?.name ?? "Unknown";
      scenarioNames.set(scenarioId, scenarioName);
      allScenarioIds.add(scenarioId);

      const evaluation = convo.evaluations[0];
      const passFail = evaluation?.passFail ?? null;
      if (passFail === true) passed += 1;

      const metrics =
        evaluation?.scores?.map((s) => ({
          name: s.metricName,
          score: s.score,
          maxScore: s.maxScore,
          reasoning: s.reasoning,
        })) ?? [];

      scenarioMap.set(scenarioId, {
        scenarioName,
        score: evaluation?.overallScore ?? null,
        passFail,
        metrics,
      });
    }

    return {
      id: testRun.id,
      name: testRun.name,
      agent: {
        name: agent?.name ?? "Unknown",
        model: agent?.model ?? "Unknown",
        temperature: agent?.temperature ?? null,
        systemPrompt: agent?.systemPrompt ?? "",
      },
      systemPromptSnapshot: (testRun as Record<string, unknown>).systemPromptSnapshot as string | null | undefined,
      conversationScores: (testRun as Record<string, unknown>).conversationScores as number[] | null | undefined,
      scoreStdDev: (testRun as Record<string, unknown>).scoreStdDev as number | null | undefined,
      aggregateScore: testRun.aggregateScore,
      passRate: { passed, total },
      totalTokens,
      totalCost,
      scenarios: scenarioMap,
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">
            {experiment.name}
          </h1>
          {experiment.description && (
            <p className="mt-2 text-[#666]">
              {experiment.description}
            </p>
          )}
        </div>
        <DeleteExperimentButton experimentId={experimentId} />
      </div>

      <ComparisonView
        runs={runs}
        allScenarioIds={Array.from(allScenarioIds)}
        scenarioNames={scenarioNames}
      />
    </div>
  );
}

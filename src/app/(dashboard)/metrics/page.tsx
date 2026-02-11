import { getMetrics } from "./actions";
import { MetricsList } from "./metrics-list";

export const dynamic = "force-dynamic";

export default async function MetricsPage() {
  const metrics = await getMetrics();

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Evaluation Metrics
          </h1>
          <p className="mt-2 text-muted-foreground">
            Manage evaluation metrics and rubrics for scoring conversations.
          </p>
        </div>
      </div>
      <MetricsList metrics={metrics} />
    </div>
  );
}

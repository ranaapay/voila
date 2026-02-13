import { getMetrics } from "./actions";
import { MetricsList } from "./metrics-list";

export const dynamic = "force-dynamic";

export default async function MetricsPage() {
  const metrics = await getMetrics();

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">
            Evaluation Metrics
          </h1>
          <p className="mt-2 text-[#666]">
            Manage evaluation metrics and rubrics for scoring conversations.
          </p>
        </div>
      </div>
      <MetricsList metrics={metrics} />
    </div>
  );
}

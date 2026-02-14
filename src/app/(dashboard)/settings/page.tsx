import { getMetrics } from "./actions";
import { MetricsList } from "@/components/settings/metrics-list";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const metrics = await getMetrics();

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">
            Settings
          </h1>
          <p className="mt-2 text-[#666]">
            Configure evaluation metrics and platform settings.
          </p>
        </div>
      </div>
      <div className="mt-8">
        <h2 className="text-xl font-medium text-[#C0C0C0]">
          Metrics Configuration
        </h2>
        <p className="mt-1 text-sm text-[#666]">
          Manage evaluation metrics and rubrics for scoring conversations.
        </p>
        <MetricsList metrics={metrics} />
      </div>
    </div>
  );
}

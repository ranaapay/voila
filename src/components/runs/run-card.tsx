import Link from "next/link";
import { getRunLedStatus } from "@/lib/utils";
import { RackModule, RackModuleHeader, RackModuleBody, RackModuleFooter, InfoRow } from "@/components/hardware/rack-module";
import { LedIndicator } from "@/components/hardware/led-indicator";
import { LcdStrip } from "@/components/hardware/lcd-strip";

interface RunCardProps {
  run: {
    id: string;
    name: string;
    status: string;
    agentName: string | null;
    totalConversations: number;
    completedConversations: number;
    aggregateScore: number | null;
    totalCostCents: number;
    createdAt: Date | null;
  };
}

export function RunCard({ run }: RunCardProps) {
  return (
    <Link href={`/runs/${run.id}`}>
      <RackModule className="cursor-pointer">
        <RackModuleHeader>
          <span className="text-[15px] font-semibold text-[#E0E0E0] tracking-[0.2px]">
            {run.name}
          </span>
          <LedIndicator status={getRunLedStatus(run.status)} label={run.status} />
        </RackModuleHeader>
        <RackModuleBody>
          {run.agentName && (
            <InfoRow label="Agent" value={run.agentName} />
          )}
          {run.aggregateScore !== null && (
            <InfoRow
              label="Score"
              value={
                <span className={run.aggregateScore >= 6 ? "text-green-500" : "text-hw-red"}>
                  {run.aggregateScore.toFixed(1)}
                </span>
              }
            />
          )}
        </RackModuleBody>
        <RackModuleFooter>
          <LcdStrip
            label="CONVOS"
            value={`${String(run.completedConversations).padStart(2, "0")}/${String(run.totalConversations).padStart(2, "0")}`}
          />
        </RackModuleFooter>
      </RackModule>
    </Link>
  );
}

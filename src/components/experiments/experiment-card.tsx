import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { RackModule, RackModuleHeader, RackModuleBody, InfoRow } from "@/components/hardware/rack-module";
import { LedIndicator } from "@/components/hardware/led-indicator";

interface ExperimentCardProps {
  experiment: {
    id: string;
    name: string;
    description: string | null;
    runCount: number;
    createdAt: Date | null;
  };
}

export function ExperimentCard({ experiment }: ExperimentCardProps) {
  return (
    <Link href={`/experiments/${experiment.id}`}>
      <RackModule className="cursor-pointer">
        <RackModuleHeader>
          <div className="flex items-center gap-3">
            <FlaskConical className="h-5 w-5 text-[#555]" />
            <span className="text-[15px] font-semibold text-[#E0E0E0] tracking-[0.2px]">
              {experiment.name}
            </span>
          </div>
          <LedIndicator status="active" />
        </RackModuleHeader>
        <RackModuleBody>
          {experiment.description && (
            <p className="text-[11px] text-[#666] line-clamp-2 mb-1">{experiment.description}</p>
          )}
          <InfoRow
            label="Runs"
            value={`${experiment.runCount} ${experiment.runCount === 1 ? "run" : "runs"}`}
          />
          {experiment.createdAt && (
            <InfoRow
              label="Created"
              value={new Date(experiment.createdAt).toLocaleDateString()}
            />
          )}
        </RackModuleBody>
      </RackModule>
    </Link>
  );
}

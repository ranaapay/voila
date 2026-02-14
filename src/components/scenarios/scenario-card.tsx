import Link from "next/link";
import { FileText } from "lucide-react";
import { RackModule, RackModuleHeader, RackModuleBody, InfoRow } from "@/components/hardware/rack-module";
import { LedIndicator } from "@/components/hardware/led-indicator";

interface ScenarioCardProps {
  scenario: {
    id: string;
    name: string;
    description: string | null;
    goal: string;
    maxTurns: number;
    tags: string[] | null;
  };
  hrefOverride?: string;
}

export function ScenarioCard({ scenario, hrefOverride }: ScenarioCardProps) {
  return (
    <Link href={hrefOverride ?? `/scenarios/${scenario.id}`}>
      <RackModule className="cursor-pointer">
        <RackModuleHeader>
          <div className="flex items-center gap-3">
            <FileText className="h-5 w-5 text-[#555]" />
            <span className="text-[15px] font-semibold text-[#E0E0E0] tracking-[0.2px]">
              {scenario.name}
            </span>
          </div>
          <LedIndicator status="active" />
        </RackModuleHeader>
        <RackModuleBody>
          <p className="text-[11px] text-[#666] line-clamp-2 mb-1">{scenario.goal}</p>
          <InfoRow label="Max Turns" value={String(scenario.maxTurns)} />
          {scenario.tags && scenario.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-1">
              {scenario.tags.map((tag, index) => (
                <span key={`${scenario.id}-${tag}-${index}`} className="lcd-badge text-[10px]">
                  {tag}
                </span>
              ))}
            </div>
          )}
        </RackModuleBody>
      </RackModule>
    </Link>
  );
}

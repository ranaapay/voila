import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FileText } from "lucide-react";

interface ScenarioCardProps {
  scenario: {
    id: string;
    name: string;
    description: string | null;
    goal: string;
    maxTurns: number;
    tags: string[] | null;
  };
}

export function ScenarioCard({ scenario }: ScenarioCardProps) {
  return (
    <Link href={`/scenarios/${scenario.id}`}>
      <Card className="hover:border-primary/50 transition-colors cursor-pointer">
        <CardHeader className="flex flex-row items-center gap-3">
          <FileText className="h-8 w-8 text-muted-foreground" />
          <div className="flex-1">
            <CardTitle className="text-lg">{scenario.name}</CardTitle>
            {scenario.description && (
              <CardDescription className="line-clamp-1">
                {scenario.description}
              </CardDescription>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <p className="mb-3 text-sm text-muted-foreground line-clamp-2">
            {scenario.goal}
          </p>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">Max {scenario.maxTurns} turns</Badge>
            {scenario.tags?.map((tag, index) => (
              <Badge key={`${scenario.id}-${tag}-${index}`} variant="secondary">
                {tag}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FlaskConical } from "lucide-react";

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
      <Card className="hover:border-primary/50 transition-colors cursor-pointer">
        <CardHeader className="flex flex-row items-center gap-3">
          <FlaskConical className="h-8 w-8 text-muted-foreground" />
          <div className="flex-1">
            <CardTitle className="text-lg">{experiment.name}</CardTitle>
            {experiment.description && (
              <CardDescription className="line-clamp-2">
                {experiment.description}
              </CardDescription>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">
              {experiment.runCount} {experiment.runCount === 1 ? "run" : "runs"}
            </Badge>
            {experiment.createdAt && (
              <Badge variant="secondary">
                {new Date(experiment.createdAt).toLocaleDateString()}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

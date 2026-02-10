import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Bot } from "lucide-react";

interface AgentCardProps {
  agent: {
    id: string;
    name: string;
    description: string | null;
    model: string;
    temperature: number | null;
  };
}

export function AgentCard({ agent }: AgentCardProps) {
  return (
    <Link href={`/agents/${agent.id}`}>
      <Card className="hover:border-primary/50 transition-colors cursor-pointer">
        <CardHeader className="flex flex-row items-center gap-3">
          <Bot className="h-8 w-8 text-muted-foreground" />
          <div className="flex-1">
            <CardTitle className="text-lg">{agent.name}</CardTitle>
            {agent.description && (
              <CardDescription className="line-clamp-1">
                {agent.description}
              </CardDescription>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Badge variant="secondary">{agent.model}</Badge>
            <Badge variant="outline">temp: {agent.temperature ?? 0.7}</Badge>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

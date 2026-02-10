"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { AlertCircle, CheckCircle, XCircle } from "lucide-react";
import type { AudioFeatures } from "@/lib/audio/features";

interface InterruptionMetricsPanelProps {
  audioFeatures: AudioFeatures;
  turnTakingScore?: number;
}

function getInterruptionSeverity(rate: number): {
  label: string;
  variant: "default" | "secondary" | "destructive";
  icon: typeof CheckCircle;
  color: string;
} {
  if (rate <= 0.1)
    return {
      label: "Excellent",
      variant: "default",
      icon: CheckCircle,
      color: "text-green-500",
    };
  if (rate <= 0.25)
    return {
      label: "Good",
      variant: "secondary",
      icon: CheckCircle,
      color: "text-blue-500",
    };
  if (rate <= 0.5)
    return {
      label: "Fair",
      variant: "secondary",
      icon: AlertCircle,
      color: "text-yellow-500",
    };
  if (rate <= 0.75)
    return {
      label: "Poor",
      variant: "destructive",
      icon: AlertCircle,
      color: "text-orange-500",
    };
  return {
    label: "Critical",
    variant: "destructive",
    icon: XCircle,
    color: "text-red-500",
  };
}

export function InterruptionMetricsPanel({
  audioFeatures,
  turnTakingScore,
}: InterruptionMetricsPanelProps) {
  const agentInterruptionRate = audioFeatures.agentInterruptionRate;
  const severity = getInterruptionSeverity(agentInterruptionRate);
  const Icon = severity.icon;

  // Calculate expected score range based on interruption rate
  const getExpectedScoreRange = (rate: number) => {
    if (rate <= 0.1) return "9-10";
    if (rate <= 0.25) return "7-8";
    if (rate <= 0.5) return "5-6";
    if (rate <= 0.75) return "3-4";
    return "1-2";
  };

  return (
    <Card className="border-2">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <Icon className={`h-5 w-5 ${severity.color}`} />
              Interruption Analysis
            </CardTitle>
            <CardDescription>
              Turn-taking quality and conversation flow metrics
            </CardDescription>
          </div>
          <Badge variant={severity.variant} className="text-base px-3 py-1">
            {severity.label}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Agent Interruption Rate - Primary Metric */}
        <div className="space-y-3">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-sm font-medium">Agent Interruption Rate</p>
              <p className="text-xs text-muted-foreground">
                How often the agent was cut off mid-response
              </p>
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold">
                {(agentInterruptionRate * 100).toFixed(0)}%
              </p>
              <p className="text-xs text-muted-foreground">
                {audioFeatures.agentInterruptedCount} of{" "}
                {audioFeatures.turnCount} turns
              </p>
            </div>
          </div>
          <Progress
            value={agentInterruptionRate * 100}
            className="h-3"
            indicatorClassName={
              agentInterruptionRate > 0.75
                ? "bg-red-500"
                : agentInterruptionRate > 0.5
                  ? "bg-orange-500"
                  : agentInterruptionRate > 0.25
                    ? "bg-yellow-500"
                    : "bg-green-500"
            }
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>0% (Perfect)</span>
            <span>25% (Good)</span>
            <span>50% (Fair)</span>
            <span>75% (Poor)</span>
            <span>100% (Critical)</span>
          </div>
        </div>

        {/* Turn-Taking Quality Score */}
        {turnTakingScore !== undefined && (
          <div className="rounded-lg border bg-muted/50 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Turn-Taking Quality Score</p>
                <p className="text-xs text-muted-foreground">
                  LLM judge evaluation (expected: {getExpectedScoreRange(agentInterruptionRate)})
                </p>
              </div>
              <div className="text-right">
                <Badge
                  variant={turnTakingScore >= 7 ? "default" : "destructive"}
                  className="text-lg px-3 py-1"
                >
                  {turnTakingScore}/10
                </Badge>
              </div>
            </div>
          </div>
        )}

        {/* Detailed Breakdown */}
        <div className="grid grid-cols-2 gap-4 pt-4 border-t">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Total Interruptions</p>
            <p className="text-2xl font-bold">{audioFeatures.totalInterruptions}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Overall Rate</p>
            <p className="text-2xl font-bold">
              {(audioFeatures.interruptionRate * 100).toFixed(0)}%
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Agent Interrupted</p>
            <p className="text-lg font-medium text-red-600">
              {audioFeatures.agentInterruptedCount}x
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Caller Interrupted</p>
            <p className="text-lg font-medium text-blue-600">
              {audioFeatures.callerInterruptedCount}x
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Overlap Duration</p>
            <p className="text-lg font-medium">
              {(audioFeatures.overlapDurationMs / 1000).toFixed(1)}s
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Silence Ratio</p>
            <p className="text-lg font-medium">
              {(audioFeatures.silenceRatio * 100).toFixed(1)}%
            </p>
          </div>
        </div>

        {/* Recommendations */}
        {agentInterruptionRate > 0.25 && (
          <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4 dark:border-yellow-900 dark:bg-yellow-950">
            <p className="text-sm font-medium text-yellow-900 dark:text-yellow-100">
              ⚠️ Recommendations
            </p>
            <ul className="mt-2 space-y-1 text-xs text-yellow-800 dark:text-yellow-200">
              {agentInterruptionRate > 0.75 && (
                <li>• <strong>Critical:</strong> Review VAD sensitivity - agent cannot complete responses</li>
              )}
              {agentInterruptionRate > 0.5 && (
                <li>• Increase end-of-turn silence threshold (200-300ms recommended)</li>
              )}
              <li>• Check if test caller is responding too quickly after silence detection</li>
              <li>• Consider adaptive turn-taking based on question vs. statement context</li>
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  isSignificantRegression,
  type SignificanceResult,
} from "@/lib/statistics/significance";

const REGRESSION_THRESHOLD = 1.0; // score drop > 1.0 triggers regression (fallback)

interface Regression {
  runName: string;
  type: "overall" | "scenario";
  scenarioName?: string;
  baselineScore: number;
  currentScore: number;
  delta: number;
  pValue?: number;
  confidence?: string;
  isStatisticallySignificant?: boolean;
}

function detectRegressions(runs: RunData[], allScenarioIds: string[], scenarioNames: Map<string, string>): Regression[] {
  if (runs.length < 2) return [];
  const baseline = runs[0];
  const regressions: Regression[] = [];

  for (let i = 1; i < runs.length; i++) {
    const run = runs[i];

    // Check overall score regression with statistical significance
    if (baseline.aggregateScore !== null && run.aggregateScore !== null) {
      const delta = run.aggregateScore - baseline.aggregateScore;

      // Use statistical test if we have conversation-level scores
      if (baseline.conversationScores?.length && run.conversationScores?.length) {
        const result = isSignificantRegression(
          baseline.conversationScores,
          run.conversationScores
        );
        if (result.isRegression || (delta < -REGRESSION_THRESHOLD && (result.confidence === "high" || result.confidence === "moderate"))) {
          regressions.push({
            runName: run.name,
            type: "overall",
            baselineScore: baseline.aggregateScore,
            currentScore: run.aggregateScore,
            delta,
            pValue: result.pValue,
            confidence: result.confidence,
            isStatisticallySignificant: result.isRegression,
          });
        }
      } else if (delta < -REGRESSION_THRESHOLD) {
        // Fallback to simple threshold when no per-conversation data
        regressions.push({
          runName: run.name,
          type: "overall",
          baselineScore: baseline.aggregateScore,
          currentScore: run.aggregateScore,
          delta,
        });
      }
    }

    // Check per-scenario regressions (simple threshold, no per-scenario conversation scores)
    for (const scenarioId of allScenarioIds) {
      const baselineScenario = baseline.scenarios.get(scenarioId);
      const currentScenario = run.scenarios.get(scenarioId);
      if (baselineScenario?.score != null && currentScenario?.score != null) {
        const delta = currentScenario.score - baselineScenario.score;
        if (delta < -REGRESSION_THRESHOLD) {
          regressions.push({
            runName: run.name,
            type: "scenario",
            scenarioName: scenarioNames.get(scenarioId) ?? "Unknown",
            baselineScore: baselineScenario.score,
            currentScore: currentScenario.score,
            delta,
          });
        }
      }
    }
  }

  return regressions;
}

// Types for processed experiment data
export interface RunData {
  id: string;
  name: string;
  agent: {
    name: string;
    model: string;
    temperature: number | null;
    systemPrompt: string;
  };
  systemPromptSnapshot?: string | null;
  conversationScores?: number[] | null;
  scoreStdDev?: number | null;
  aggregateScore: number | null;
  passRate: { passed: number; total: number };
  totalTokens: number;
  totalCost: number;
  scenarios: Map<
    string,
    {
      scenarioName: string;
      score: number | null;
      passFail: boolean | null;
      metrics: { name: string; score: number; maxScore: number; reasoning: string | null }[];
    }
  >;
}

interface ComparisonViewProps {
  runs: RunData[];
  allScenarioIds: string[];
  scenarioNames: Map<string, string>;
}

function formatDelta(value: number, format: "number" | "percent" = "number") {
  if (format === "percent") {
    const sign = value >= 0 ? "+" : "";
    return `${sign}${value.toFixed(1)}%`;
  }
  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}`;
}

function DeltaBadge({ value, invert = false }: { value: number; invert?: boolean }) {
  const isPositive = invert ? value < 0 : value > 0;
  const isNegative = invert ? value > 0 : value < 0;
  return (
    <span
      className={cn(
        "ml-1 text-xs font-medium",
        isPositive && "text-green-600",
        isNegative && "text-red-600",
        !isPositive && !isNegative && "text-muted-foreground"
      )}
    >
      ({formatDelta(value)})
    </span>
  );
}

export function ComparisonView({ runs, allScenarioIds, scenarioNames }: ComparisonViewProps) {
  const [configOpen, setConfigOpen] = useState(false);
  const [promptsVisible, setPromptsVisible] = useState<Record<number, boolean>>({});
  const [expandedScenarios, setExpandedScenarios] = useState<Set<string>>(new Set());

  const baseline = runs[0];

  function toggleScenario(scenarioId: string) {
    setExpandedScenarios((prev) => {
      const next = new Set(prev);
      if (next.has(scenarioId)) {
        next.delete(scenarioId);
      } else {
        next.add(scenarioId);
      }
      return next;
    });
  }

  const regressions = detectRegressions(runs, allScenarioIds, scenarioNames);

  return (
    <div className="space-y-6">
      {/* Regression Warnings */}
      {regressions.length > 0 && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Regression Detected
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {regressions.map((r, i) => (
              <div key={i} className="flex items-center gap-2 text-sm">
                <Badge variant="destructive" className="text-xs">
                  {r.delta.toFixed(1)}
                </Badge>
                <span>
                  <strong>{r.runName}</strong>
                  {r.type === "scenario" && (
                    <> on <em>{r.scenarioName}</em></>
                  )}
                  {" "}dropped from {r.baselineScore.toFixed(1)} to {r.currentScore.toFixed(1)}
                  {r.pValue !== undefined && (
                    <span className="ml-1 text-xs text-muted-foreground">
                      (p={r.pValue.toFixed(3)}, {r.confidence} confidence)
                    </span>
                  )}
                  {r.confidence === "insufficient data" && (
                    <span className="ml-1 text-xs text-muted-foreground">
                      (insufficient data for statistical test)
                    </span>
                  )}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Section A: Configuration Comparison */}
      <Card>
        <Collapsible open={configOpen} onOpenChange={setConfigOpen}>
          <CardHeader className="cursor-pointer" onClick={() => setConfigOpen(!configOpen)}>
            <CollapsibleTrigger asChild>
              <div className="flex items-center gap-2">
                {configOpen ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
                <CardTitle>Configuration Comparison</CardTitle>
              </div>
            </CollapsibleTrigger>
          </CardHeader>
          <CollapsibleContent>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-40">Property</TableHead>
                    {runs.map((run) => (
                      <TableHead key={run.id}>{run.name}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-medium">Agent Name</TableCell>
                    {runs.map((run) => (
                      <TableCell key={run.id}>{run.agent.name}</TableCell>
                    ))}
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Model</TableCell>
                    {runs.map((run) => (
                      <TableCell key={run.id}>{run.agent.model}</TableCell>
                    ))}
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Temperature</TableCell>
                    {runs.map((run) => (
                      <TableCell key={run.id}>
                        {run.agent.temperature ?? "default"}
                      </TableCell>
                    ))}
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium align-top">System Prompt</TableCell>
                    {runs.map((run, idx) => (
                      <TableCell key={run.id}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setPromptsVisible((prev) => ({
                              ...prev,
                              [idx]: !prev[idx],
                            }))
                          }
                        >
                          {promptsVisible[idx] ? "Hide" : "Show"}
                        </Button>
                        {promptsVisible[idx] && (
                          <pre className="mt-2 max-h-48 overflow-auto rounded bg-muted p-2 text-xs whitespace-pre-wrap">
                            {run.systemPromptSnapshot ?? run.agent.systemPrompt}
                          </pre>
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      {/* Section B: Overall Results */}
      <Card>
        <CardHeader>
          <CardTitle>Overall Results</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-40">Metric</TableHead>
                {runs.map((run, idx) => (
                  <TableHead key={run.id}>
                    {run.name}
                    {idx === 0 && (
                      <Badge variant="secondary" className="ml-2 text-xs">
                        baseline
                      </Badge>
                    )}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">Aggregate Score</TableCell>
                {runs.map((run, idx) => {
                  const score = run.aggregateScore;
                  const baselineScore = baseline.aggregateScore;
                  const isRegressed = idx > 0 && score !== null && baselineScore !== null && (score - baselineScore) < -REGRESSION_THRESHOLD;
                  return (
                    <TableCell key={run.id}>
                      <span className="inline-flex items-center gap-1">
                        {score !== null ? `${score.toFixed(1)} / 10` : "N/A"}
                        {idx > 0 && score !== null && baselineScore !== null && (
                          <DeltaBadge value={score - baselineScore} />
                        )}
                        {isRegressed && (
                          <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
                        )}
                      </span>
                    </TableCell>
                  );
                })}
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Pass Rate</TableCell>
                {runs.map((run, idx) => {
                  const rate =
                    run.passRate.total > 0
                      ? (run.passRate.passed / run.passRate.total) * 100
                      : 0;
                  const baselineRate =
                    baseline.passRate.total > 0
                      ? (baseline.passRate.passed / baseline.passRate.total) * 100
                      : 0;
                  return (
                    <TableCell key={run.id}>
                      {run.passRate.passed}/{run.passRate.total} ({rate.toFixed(0)}%)
                      {idx > 0 && (
                        <DeltaBadge value={rate - baselineRate} />
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Total Tokens</TableCell>
                {runs.map((run, idx) => {
                  const delta =
                    baseline.totalTokens > 0
                      ? ((run.totalTokens - baseline.totalTokens) / baseline.totalTokens) * 100
                      : 0;
                  return (
                    <TableCell key={run.id}>
                      {run.totalTokens.toLocaleString()}
                      {idx > 0 && (
                        <span
                          className={cn(
                            "ml-1 text-xs font-medium",
                            delta < 0 && "text-green-600",
                            delta > 0 && "text-red-600",
                            delta === 0 && "text-muted-foreground"
                          )}
                        >
                          ({formatDelta(delta, "percent")})
                        </span>
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Total Cost</TableCell>
                {runs.map((run, idx) => {
                  const delta =
                    baseline.totalCost > 0
                      ? ((run.totalCost - baseline.totalCost) / baseline.totalCost) * 100
                      : 0;
                  return (
                    <TableCell key={run.id}>
                      ${(run.totalCost / 100).toFixed(4)}
                      {idx > 0 && (
                        <span
                          className={cn(
                            "ml-1 text-xs font-medium",
                            delta < 0 && "text-green-600",
                            delta > 0 && "text-red-600",
                            delta === 0 && "text-muted-foreground"
                          )}
                        >
                          ({formatDelta(delta, "percent")})
                        </span>
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Section C: Per-Scenario Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Per-Scenario Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-56">Scenario</TableHead>
                {runs.map((run, idx) => (
                  <TableHead key={run.id}>
                    {run.name}
                    {idx === 0 && (
                      <Badge variant="secondary" className="ml-2 text-xs">
                        baseline
                      </Badge>
                    )}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {allScenarioIds.map((scenarioId) => {
                const isExpanded = expandedScenarios.has(scenarioId);
                const scenarioName = scenarioNames.get(scenarioId) ?? "Unknown";

                // Gather all unique metric names across runs for this scenario
                const allMetricNames = new Set<string>();
                runs.forEach((run) => {
                  const s = run.scenarios.get(scenarioId);
                  s?.metrics.forEach((m) => allMetricNames.add(m.name));
                });

                return (
                  <Collapsible key={scenarioId} asChild open={isExpanded} onOpenChange={() => toggleScenario(scenarioId)}>
                    <>
                      <CollapsibleTrigger asChild>
                        <TableRow className="cursor-pointer hover:bg-muted/50">
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-1">
                              {isExpanded ? (
                                <ChevronDown className="h-3 w-3" />
                              ) : (
                                <ChevronRight className="h-3 w-3" />
                              )}
                              {scenarioName}
                            </div>
                          </TableCell>
                          {runs.map((run, idx) => {
                            const s = run.scenarios.get(scenarioId);
                            if (!s) {
                              return (
                                <TableCell key={run.id}>
                                  <span className="text-sm text-muted-foreground italic">
                                    Not in this run
                                  </span>
                                </TableCell>
                              );
                            }
                            const baselineScenario = baseline.scenarios.get(scenarioId);
                            const baselineScore = baselineScenario?.score;
                            const scenarioRegressed = idx > 0 && s.score !== null && baselineScore != null && (s.score - baselineScore) < -REGRESSION_THRESHOLD;
                            return (
                              <TableCell key={run.id}>
                                <div className="flex items-center gap-2">
                                  <span>
                                    {s.score !== null ? s.score.toFixed(1) : "N/A"}
                                  </span>
                                  {s.passFail !== null && (
                                    <Badge
                                      variant={s.passFail ? "default" : "destructive"}
                                      className="text-xs"
                                    >
                                      {s.passFail ? "PASS" : "FAIL"}
                                    </Badge>
                                  )}
                                  {idx > 0 &&
                                    s.score !== null &&
                                    baselineScore !== null &&
                                    baselineScore !== undefined && (
                                      <DeltaBadge value={s.score - baselineScore} />
                                    )}
                                  {scenarioRegressed && (
                                    <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
                                  )}
                                </div>
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      </CollapsibleTrigger>
                      <CollapsibleContent asChild>
                        <>
                          {Array.from(allMetricNames).map((metricName) => (
                            <TableRow key={`${scenarioId}-${metricName}`} className="bg-muted/30">
                              <TableCell className="pl-10 text-sm text-muted-foreground">
                                {metricName}
                              </TableCell>
                              {runs.map((run, idx) => {
                                const s = run.scenarios.get(scenarioId);
                                const metric = s?.metrics.find((m) => m.name === metricName);
                                if (!s) {
                                  return <TableCell key={run.id}>-</TableCell>;
                                }
                                if (!metric) {
                                  return <TableCell key={run.id}>-</TableCell>;
                                }
                                const baselineMetric = baseline.scenarios
                                  .get(scenarioId)
                                  ?.metrics.find((m) => m.name === metricName);
                                const normalizedScore =
                                  metric.maxScore > 0
                                    ? (metric.score / metric.maxScore) * 10
                                    : 0;
                                const baselineNormalized =
                                  baselineMetric && baselineMetric.maxScore > 0
                                    ? (baselineMetric.score / baselineMetric.maxScore) * 10
                                    : null;
                                return (
                                  <TableCell key={run.id}>
                                    <span>{normalizedScore.toFixed(1)}/10</span>
                                    {idx > 0 && baselineNormalized !== null && (
                                      <DeltaBadge value={normalizedScore - baselineNormalized} />
                                    )}
                                  </TableCell>
                                );
                              })}
                            </TableRow>
                          ))}
                        </>
                      </CollapsibleContent>
                    </>
                  </Collapsible>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

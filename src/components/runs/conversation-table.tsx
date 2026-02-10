"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ConversationFilters,
  defaultFilters,
  type FilterState,
} from "@/components/conversations/conversation-filters";

interface ConversationRow {
  id: string;
  status: string;
  turnCount: number;
  scenarioId: string | null;
  scenarioName: string;
  overallScore: number | null;
  passFail: boolean | null;
}

interface ConversationTableProps {
  conversations: ConversationRow[];
  runId: string;
}

export function ConversationTable({ conversations, runId }: ConversationTableProps) {
  const [filters, setFilters] = useState<FilterState>(defaultFilters);

  const scenarioOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of conversations) {
      if (c.scenarioId) {
        map.set(c.scenarioId, c.scenarioName);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [conversations]);

  const filtered = useMemo(() => {
    return conversations.filter((c) => {
      // Pass/fail filter
      if (filters.passFail === "pass" && c.passFail !== true) return false;
      if (filters.passFail === "fail" && c.passFail !== false) return false;

      // Score range filter
      if (filters.scoreMin !== "") {
        const min = parseFloat(filters.scoreMin);
        if (!isNaN(min) && (c.overallScore === null || c.overallScore < min)) return false;
      }
      if (filters.scoreMax !== "") {
        const max = parseFloat(filters.scoreMax);
        if (!isNaN(max) && (c.overallScore === null || c.overallScore > max)) return false;
      }

      // Scenario filter
      if (filters.scenario !== "all" && c.scenarioId !== filters.scenario) return false;

      return true;
    });
  }, [conversations, filters]);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Conversations</CardTitle>
          <span className="text-sm text-muted-foreground">
            {filtered.length} of {conversations.length}
          </span>
        </div>
        <ConversationFilters
          filters={filters}
          onChange={setFilters}
          scenarioOptions={scenarioOptions}
        />
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">
            No conversations match the current filters.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Scenario</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Turns</TableHead>
                <TableHead>Score</TableHead>
                <TableHead>Pass/Fail</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((convo) => (
                <TableRow key={convo.id}>
                  <TableCell>
                    <Link
                      href={`/runs/${runId}/${convo.id}`}
                      className="font-medium hover:underline"
                    >
                      {convo.scenarioName}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        convo.status === "completed"
                          ? "default"
                          : "destructive"
                      }
                    >
                      {convo.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{convo.turnCount}</TableCell>
                  <TableCell>
                    {convo.overallScore?.toFixed(1) ?? "N/A"}
                  </TableCell>
                  <TableCell>
                    {convo.passFail !== null && convo.passFail !== undefined ? (
                      <Badge
                        variant={convo.passFail ? "default" : "destructive"}
                      >
                        {convo.passFail ? "PASS" : "FAIL"}
                      </Badge>
                    ) : (
                      "N/A"
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

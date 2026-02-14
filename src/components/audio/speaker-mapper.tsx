"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

interface SpeakerStats {
  speaker: number;
  wordCount: number;
  avgUtteranceLength: number;
  speakingTimeMs: number;
  sampleText: string;
}

interface TranscriptTurn {
  role: "caller" | "agent";
  content: string;
}

interface SpeakerMapperProps {
  uploadId: string;
  onMappingConfirmed: (
    mapping: { caller: number; agent: number },
    agentSystemPrompt: string
  ) => void;
}

export function SpeakerMapper({
  uploadId,
  onMappingConfirmed,
}: SpeakerMapperProps) {
  const [speakers, setSpeakers] = useState<SpeakerStats[]>([]);
  const [mapping, setMapping] = useState<{
    caller: number;
    agent: number;
  } | null>(null);
  const [transcriptPreview, setTranscriptPreview] = useState<
    TranscriptTurn[]
  >([]);
  const [agentSystemPrompt, setAgentSystemPrompt] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function analyze() {
      try {
        setIsLoading(true);
        const res = await fetch(`/api/audio/${uploadId}/speakers`, {
          method: "POST",
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Speaker analysis failed");
        }

        const data = await res.json();
        setSpeakers(data.speakers);
        setMapping(data.suggestedMapping);
        setTranscriptPreview(data.transcriptPreview);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Speaker analysis failed";
        setError(msg);
        toast.error(msg);
      } finally {
        setIsLoading(false);
      }
    }
    analyze();
  }, [uploadId]);

  const handleConfirm = useCallback(() => {
    if (!mapping) return;
    setIsProcessing(true);
    onMappingConfirmed(mapping, agentSystemPrompt);
  }, [mapping, agentSystemPrompt, onMappingConfirmed]);

  const formatDuration = (ms: number): string => {
    const seconds = Math.round(ms / 1000);
    if (seconds < 60) return `${seconds}s`;
    return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Analyzing Speakers...</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Transcribing audio and identifying speakers...
          </div>
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Analysis Failed</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-destructive">{error}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Speaker Analysis</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {speakers.map((speaker) => (
            <div
              key={speaker.speaker}
              className="rounded-lg border p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium">
                  Speaker {speaker.speaker}
                </span>
                <div className="flex gap-4 text-xs text-muted-foreground">
                  <span>{speaker.wordCount} words</span>
                  <span>{formatDuration(speaker.speakingTimeMs)}</span>
                </div>
              </div>
              <p className="text-sm text-muted-foreground italic">
                &quot;{speaker.sampleText}&quot;
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Assign Roles</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Caller</Label>
              <Select
                value={String(mapping?.caller ?? "")}
                onValueChange={(v) =>
                  setMapping((prev) =>
                    prev
                      ? { ...prev, caller: Number(v) }
                      : { caller: Number(v), agent: 0 }
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select speaker" />
                </SelectTrigger>
                <SelectContent>
                  {speakers.map((s) => (
                    <SelectItem
                      key={s.speaker}
                      value={String(s.speaker)}
                    >
                      Speaker {s.speaker}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Agent</Label>
              <Select
                value={String(mapping?.agent ?? "")}
                onValueChange={(v) =>
                  setMapping((prev) =>
                    prev
                      ? { ...prev, agent: Number(v) }
                      : { caller: 0, agent: Number(v) }
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select speaker" />
                </SelectTrigger>
                <SelectContent>
                  {speakers.map((s) => (
                    <SelectItem
                      key={s.speaker}
                      value={String(s.speaker)}
                    >
                      Speaker {s.speaker}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {transcriptPreview.length > 0 && (
            <div className="space-y-2">
              <Label>Transcript Preview</Label>
              <div className="rounded-lg border p-4 space-y-2 max-h-48 overflow-y-auto">
                {transcriptPreview.map((turn, i) => (
                  <div key={i} className="text-sm">
                    <span className="font-medium uppercase text-xs">
                      {turn.role}:{" "}
                    </span>
                    <span className="text-muted-foreground">
                      {turn.content}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="systemPrompt">
              Agent System Prompt (for evaluation context)
            </Label>
            <Textarea
              id="systemPrompt"
              placeholder="Paste the agent's system prompt here to provide context for evaluation..."
              value={agentSystemPrompt}
              onChange={(e) => setAgentSystemPrompt(e.target.value)}
              rows={4}
            />
          </div>

          <Button
            onClick={handleConfirm}
            disabled={
              !mapping ||
              mapping.caller === mapping.agent ||
              isProcessing
            }
            className="w-full"
          >
            {isProcessing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Starting Evaluation...
              </>
            ) : (
              "Start Evaluation"
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { useState } from "react";
import { MessageSquare, Mic } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface ModeSelectorProps {
  livekitConfigured: boolean;
}

export function ModeSelector({ livekitConfigured }: ModeSelectorProps) {
  const [mode, setMode] = useState<"simulation" | "voice">("simulation");

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Card
          className={cn(
            "cursor-pointer transition-colors",
            mode === "simulation"
              ? "border-primary bg-primary/5"
              : "hover:bg-muted/50"
          )}
          onClick={() => setMode("simulation")}
        >
          <CardContent className="flex items-center gap-3 p-4">
            <div
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-lg",
                mode === "simulation"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted"
              )}
            >
              <MessageSquare className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <p className="font-medium">Simulation</p>
              <p className="text-xs text-muted-foreground">~$0.01 per scenario</p>
            </div>
          </CardContent>
        </Card>

        <Card
          className={cn(
            "transition-colors",
            !livekitConfigured && "opacity-50 cursor-not-allowed",
            livekitConfigured && mode === "voice"
              ? "border-primary bg-primary/5 cursor-pointer"
              : livekitConfigured && "hover:bg-muted/50 cursor-pointer"
          )}
          onClick={() => livekitConfigured && setMode("voice")}
        >
          <CardContent className="flex items-center gap-3 p-4">
            <div
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-lg",
                mode === "voice"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted"
              )}
            >
              <Mic className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <p className="font-medium">Voice</p>
              <p className="text-xs text-muted-foreground">
                {livekitConfigured ? "~$0.30-0.50 per scenario" : "Not configured"}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {mode === "voice" && (
        <>
          <div className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm text-amber-600 dark:text-amber-400">
            Voice tests use real-time audio processing and cost significantly more than text simulations.
          </div>
          <div className="space-y-2">
            <Label htmlFor="livekitAgentName">LiveKit Agent Name</Label>
            <Input
              id="livekitAgentName"
              name="livekitAgentName"
              placeholder="e.g., CA_FSVP9ygdpKzZ"
            />
            <p className="text-xs text-muted-foreground">
              Your LiveKit Cloud agent name to test. Found in LiveKit Console under Agents.
            </p>
          </div>
        </>
      )}

      <input type="hidden" name="mode" value={mode} />
    </div>
  );
}

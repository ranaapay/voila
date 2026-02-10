"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";

interface ProcessingStatusProps {
  uploadId: string;
  onRetry?: () => void;
}

export function ProcessingStatus({
  uploadId,
  onRetry,
}: ProcessingStatusProps) {
  const router = useRouter();
  const [status, setStatus] = useState<string>("processing");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const poll = useCallback(async () => {
    try {
      const res = await fetch(`/api/audio/${uploadId}/status`);
      if (!res.ok) return;

      const data = await res.json();
      setStatus(data.status);

      if (data.status === "completed" && data.conversationId) {
        router.push(`/conversations/${data.conversationId}`);
      } else if (data.status === "failed") {
        setErrorMessage(data.errorMessage || "Processing failed");
      }
    } catch {
      // Silently retry on network errors
    }
  }, [uploadId, router]);

  useEffect(() => {
    // Use a short initial delay instead of calling poll synchronously
    const timeout = setTimeout(poll, 100);
    const interval = setInterval(poll, 2000);
    return () => {
      clearTimeout(timeout);
      clearInterval(interval);
    };
  }, [poll]);

  const steps = [
    { key: "transcribing", label: "Transcribing Audio" },
    { key: "extracting", label: "Extracting Features" },
    { key: "evaluating", label: "Evaluating Conversation" },
    { key: "done", label: "Complete" },
  ];

  const currentStep =
    status === "completed"
      ? 3
      : status === "failed"
        ? -1
        : status === "processing"
          ? 1
          : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {status === "failed" ? "Processing Failed" : "Processing Audio"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {status === "failed" ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-destructive">
              <XCircle className="h-5 w-5" />
              <p className="text-sm">{errorMessage}</p>
            </div>
            {onRetry && (
              <Button variant="outline" onClick={onRetry}>
                Try Again
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {steps.map((step, i) => (
              <div key={step.key} className="flex items-center gap-3">
                {i < currentStep ? (
                  <CheckCircle2 className="h-5 w-5 text-primary" />
                ) : i === currentStep ? (
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                ) : (
                  <div className="h-5 w-5 rounded-full border-2 border-muted" />
                )}
                <span
                  className={
                    i <= currentStep
                      ? "text-sm font-medium"
                      : "text-sm text-muted-foreground"
                  }
                >
                  {step.label}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

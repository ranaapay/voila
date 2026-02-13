"use client";

import { useState, useCallback } from "react";
import { AudioUploader } from "@/components/audio/audio-uploader";
import { SpeakerMapper } from "@/components/audio/speaker-mapper";
import { ProcessingStatus } from "@/components/audio/processing-status";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

type Stage = "upload" | "speakers" | "processing";

export default function UploadPage() {
  const [stage, setStage] = useState<Stage>("upload");
  const [uploadId, setUploadId] = useState<string | null>(null);

  const handleUploadComplete = useCallback((id: string) => {
    setUploadId(id);
    setStage("speakers");
  }, []);

  const handleMappingConfirmed = useCallback(
    async (
      mapping: { caller: number; agent: number },
      agentSystemPrompt: string
    ) => {
      if (!uploadId) return;

      try {
        const res = await fetch(`/api/audio/${uploadId}/process`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ speakerMapping: mapping, agentSystemPrompt }),
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Failed to start processing");
        }

        setStage("processing");
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to start processing"
        );
      }
    },
    [uploadId]
  );

  const handleBack = useCallback(() => {
    if (stage === "speakers") {
      setStage("upload");
      setUploadId(null);
    } else if (stage === "processing") {
      setStage("speakers");
    }
  }, [stage]);

  const titles: Record<Stage, { heading: string; description: string }> = {
    upload: {
      heading: "Upload Audio Conversation",
      description:
        "Upload a recorded conversation to transcribe, analyze, and evaluate.",
    },
    speakers: {
      heading: "Identify Speakers",
      description:
        "Review the detected speakers and assign caller/agent roles.",
    },
    processing: {
      heading: "Processing Audio",
      description:
        "Your audio is being transcribed and evaluated. This may take a moment.",
    },
  };

  return (
    <div className="max-w-2xl">
      {stage !== "upload" && (
        <Button
          variant="ghost"
          size="sm"
          onClick={handleBack}
          className="mb-4"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
      )}

      <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">
        {titles[stage].heading}
      </h1>
      <p className="mt-2 mb-6 text-muted-foreground">
        {titles[stage].description}
      </p>

      {stage === "upload" && (
        <AudioUploader onUploadComplete={handleUploadComplete} />
      )}

      {stage === "speakers" && uploadId && (
        <SpeakerMapper
          uploadId={uploadId}
          onMappingConfirmed={handleMappingConfirmed}
        />
      )}

      {stage === "processing" && uploadId && (
        <ProcessingStatus
          uploadId={uploadId}
          onRetry={() => {
            setStage("upload");
            setUploadId(null);
          }}
        />
      )}
    </div>
  );
}

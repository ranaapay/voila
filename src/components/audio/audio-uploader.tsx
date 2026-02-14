"use client";

import { useState, useRef, useCallback } from "react";
import { Upload, FileAudio, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const ALLOWED_EXTENSIONS = ["wav", "mp3", "m4a", "webm", "ogg"];

interface AudioUploaderProps {
  onUploadComplete: (uploadId: string) => void;
}

export function AudioUploader({ onUploadComplete }: AudioUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const validateFile = useCallback((f: File): boolean => {
    const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      toast.error(
        `Invalid file type. Accepted formats: ${ALLOWED_EXTENSIONS.join(", ")}`
      );
      return false;
    }
    return true;
  }, []);

  const uploadFile = useCallback(
    async (f: File) => {
      if (!validateFile(f)) return;

      setFile(f);
      setIsUploading(true);

      try {
        const formData = new FormData();
        formData.append("audio", f);

        const res = await fetch("/api/audio/upload", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Upload failed");
        }

        const { uploadId } = await res.json();
        toast.success("Audio file uploaded successfully");
        onUploadComplete(uploadId);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Upload failed"
        );
        setFile(null);
      } finally {
        setIsUploading(false);
      }
    },
    [onUploadComplete, validateFile]
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (!isUploading) setIsDragging(true);
    },
    [isUploading]
  );

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (isUploading) return;

      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile) {
        uploadFile(droppedFile);
      }
    },
    [isUploading, uploadFile]
  );

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const selected = e.target.files?.[0];
      if (selected) {
        uploadFile(selected);
      }
    },
    [uploadFile]
  );

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <Card>
      <CardContent className="p-6">
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !isUploading && inputRef.current?.click()}
          className={cn(
            "flex flex-col items-center justify-center gap-4 rounded-lg border-2 border-dashed p-12 text-center transition-colors cursor-pointer",
            isDragging
              ? "border-primary bg-primary/5"
              : "border-muted-foreground/25 hover:border-muted-foreground/50",
            isUploading && "pointer-events-none opacity-60"
          )}
        >
          {isUploading && file ? (
            <>
              <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">{file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(file.size)} - Uploading...
                </p>
              </div>
            </>
          ) : file ? (
            <>
              <FileAudio className="h-10 w-10 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">{file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(file.size)}
                </p>
              </div>
            </>
          ) : (
            <>
              <Upload className="h-10 w-10 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">
                  Drag and drop an audio file here
                </p>
                <p className="text-xs text-muted-foreground">
                  or click to browse. Supports: {ALLOWED_EXTENSIONS.join(", ")}
                </p>
              </div>
              <Button variant="outline" size="sm" type="button">
                Choose File
              </Button>
            </>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="audio/*"
          onChange={handleFileChange}
          className="hidden"
        />
      </CardContent>
    </Card>
  );
}

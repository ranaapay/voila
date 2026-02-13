"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Upload, FileJson, AlertCircle, CheckCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

export default function ImportLiveKitPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [preview, setPreview] = useState<{
    totalMessages: number;
    agentInterruptions: number;
    userInterruptions: number;
    conversationDuration: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setError(null);
    setPreview(null);

    // Validate and preview the file
    try {
      const text = await selectedFile.text();
      const data = JSON.parse(text);

      // Validate LiveKit chat history format
      if (!data.items || !Array.isArray(data.items)) {
        setError("Invalid file format. Expected LiveKit chat history JSON with 'items' array.");
        setFile(null);
        return;
      }

      // Count messages and interruptions
      const messages = data.items.filter((item: any) => item.type === "message");
      const agentInterruptions = messages.filter(
        (msg: any) => msg.role === "assistant" && msg.interrupted
      ).length;
      const userInterruptions = messages.filter(
        (msg: any) => msg.role === "user" && msg.interrupted
      ).length;

      // Calculate duration
      const firstMessage = messages[0];
      const lastMessage = messages[messages.length - 1];
      const duration = lastMessage?.created_at - firstMessage?.created_at;

      setPreview({
        totalMessages: messages.length,
        agentInterruptions,
        userInterruptions,
        conversationDuration: duration || 0,
      });
    } catch (err) {
      setError("Failed to parse JSON file. Please ensure it's valid LiveKit observability data.");
      setFile(null);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setIsUploading(true);
    setError(null);

    try {
      const text = await file.text();
      const chatHistory = JSON.parse(text);

      const response = await fetch("/api/test/import-livekit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatHistory }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to import conversation");
      }

      const result = await response.json();

      toast.success("LiveKit conversation imported successfully!", {
        description: `${result.interruptions.total} interruptions detected (${result.interruptions.agentInterruptionRate} agent interruption rate)`,
      });

      // Redirect to conversation page
      router.push(`/conversations/${result.conversation.id}`);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error occurred";
      setError(errorMessage);
      toast.error("Import failed", { description: errorMessage });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
          <Link href="/conversations" className="hover:underline">
            Back to Conversations
          </Link>
        </div>
        <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">Import LiveKit Conversation</h1>
        <p className="text-muted-foreground mt-2">
          Upload observability data from LiveKit Cloud to analyze interruption metrics
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Upload Chat History</CardTitle>
              <CardDescription>
                Download the chat history JSON from your LiveKit session's observability tab
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="file">LiveKit Chat History JSON</Label>
                <Input
                  id="file"
                  type="file"
                  accept=".json"
                  onChange={handleFileChange}
                  disabled={isUploading}
                />
                <p className="text-xs text-muted-foreground">
                  File should be named like: *_chat_history.json
                </p>
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {preview && (
                <Alert>
                  <CheckCircle className="h-4 w-4" />
                  <AlertDescription>
                    <div className="space-y-2">
                      <p className="font-medium">File validated successfully</p>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>Messages: {preview.totalMessages}</div>
                        <div>Duration: {Math.round(preview.conversationDuration)}s</div>
                        <div className="text-red-600">
                          Agent Interrupted: {preview.agentInterruptions}x
                        </div>
                        <div className="text-blue-600">
                          User Interrupted: {preview.userInterruptions}x
                        </div>
                      </div>
                    </div>
                  </AlertDescription>
                </Alert>
              )}

              <Button
                onClick={handleUpload}
                disabled={!file || isUploading}
                className="w-full"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Importing...
                  </>
                ) : (
                  <>
                    <Upload className="mr-2 h-4 w-4" />
                    Import Conversation
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>How to Get LiveKit Data</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex gap-3">
                  <Badge variant="outline" className="h-6 w-6 p-0 justify-center">
                    1
                  </Badge>
                  <div>
                    <p className="font-medium">Open LiveKit Dashboard</p>
                    <p className="text-sm text-muted-foreground">
                      Go to your project's sessions page
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <Badge variant="outline" className="h-6 w-6 p-0 justify-center">
                    2
                  </Badge>
                  <div>
                    <p className="font-medium">Select Your Session</p>
                    <p className="text-sm text-muted-foreground">
                      Click on the session you want to analyze
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <Badge variant="outline" className="h-6 w-6 p-0 justify-center">
                    3
                  </Badge>
                  <div>
                    <p className="font-medium">Download Data</p>
                    <p className="text-sm text-muted-foreground">
                      Click "Download Data" button to get observability JSON files
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <Badge variant="outline" className="h-6 w-6 p-0 justify-center">
                    4
                  </Badge>
                  <div>
                    <p className="font-medium">Upload Chat History</p>
                    <p className="text-sm text-muted-foreground">
                      Upload the *_chat_history.json file here
                    </p>
                  </div>
                </div>
              </div>

              <Alert>
                <FileJson className="h-4 w-4" />
                <AlertDescription>
                  <p className="font-medium mb-1">What gets analyzed:</p>
                  <ul className="text-sm space-y-1 list-disc list-inside">
                    <li>Interruption rate (agent & caller)</li>
                    <li>Response latency & timing</li>
                    <li>Speech rate & silence ratio</li>
                    <li>Turn-taking quality</li>
                    <li>Overlap duration</li>
                  </ul>
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

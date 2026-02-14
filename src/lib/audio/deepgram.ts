import { createClient } from "@deepgram/sdk";
import fs from "fs";
import path from "path";
import type { DeepgramResult } from "@/db/schema";

const MIME_TYPES: Record<string, string> = {
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".webm": "audio/webm",
  ".ogg": "audio/ogg",
};

function getDeepgramClient() {
  const apiKey = process.env.DEEPGRAM_API_KEY;
  if (!apiKey) {
    throw new Error(
      "DEEPGRAM_API_KEY environment variable is required for audio transcription. Add it to .env.local"
    );
  }
  return createClient(apiKey);
}

export async function transcribeAudio(
  filePath: string
): Promise<DeepgramResult> {
  const deepgram = getDeepgramClient();
  const buffer = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mimetype = MIME_TYPES[ext] ?? "audio/wav";

  const { result } = await deepgram.listen.prerecorded.transcribeFile(buffer, {
    model: "nova-2",
    language: "tr",
    diarize: true,
    punctuate: true,
    utterances: true,
    smart_format: true,
    sentiment: true, // Enable sentiment analysis
    mimetype,
  });

  if (!result) {
    throw new Error("Deepgram returned no result");
  }

  const channel = result.results?.channels?.[0];
  const alternative = channel?.alternatives?.[0];

  if (!alternative) {
    console.error("[Deepgram] No transcription alternatives in result:", JSON.stringify(result?.metadata ?? {}).slice(0, 500));
    throw new Error("Deepgram returned no transcription results");
  }

  if (!alternative.words?.length) {
    console.warn(`[Deepgram] Transcription returned 0 words. Detected language: ${channel?.detected_language ?? "unknown"}, duration: ${result.metadata?.duration ?? 0}s`);
  }

  const words: DeepgramResult["words"] = (alternative.words ?? []).map((w) => ({
    word: w.word,
    start: w.start,
    end: w.end,
    speaker: w.speaker ?? 0,
    confidence: w.confidence,
  }));

  const utterances: DeepgramResult["utterances"] = (
    result.results?.utterances ?? []
  ).map((u) => ({
    speaker: u.speaker ?? 0,
    start: u.start,
    end: u.end,
    transcript: u.transcript,
  }));

  // Parse sentiment data if available (from sentiments or segments)
  const rawSentiments = result.results?.sentiments?.segments ?? [];
  const sentiments: DeepgramResult["sentiments"] = Array.isArray(rawSentiments)
    ? rawSentiments.map((s: any) => ({
        speaker: s.speaker ?? 0,
        start: s.start ?? 0,
        end: s.end ?? 0,
        sentiment: (s.sentiment ?? "neutral") as "positive" | "negative" | "neutral",
        sentimentScore: s.sentiment_score ?? 0,
      }))
    : undefined;

  const durationSeconds =
    result.metadata?.duration ?? result.results?.channels?.[0]?.alternatives?.[0]?.words?.slice(-1)[0]?.end ?? 0;

  return {
    words,
    utterances,
    durationSeconds,
    sentiments: sentiments && sentiments.length > 0 ? sentiments : undefined,
  };
}

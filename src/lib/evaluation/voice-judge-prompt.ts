import type { AudioFeatures } from "@/lib/audio/features";

export function buildVoiceJudgePrompt(params: {
  agentSystemPrompt: string;
  transcript: Array<{ role: string; content: string }>;
  metricName: string;
  metricRubric: string;
  scoreRange: number;
  audioFeatures: AudioFeatures;
}): string {
  const transcriptText = params.transcript
    .map((t) => `${t.role.toUpperCase()}: ${t.content}`)
    .join("\n\n");

  const features = params.audioFeatures;

  return `You are an expert evaluator scoring a voice AI agent's performance based on both the conversation transcript and audio analysis data.

## Agent's System Prompt
${params.agentSystemPrompt}

## Conversation Transcript
${transcriptText}

## Audio Analysis Data
- Average Response Latency: ${Math.round(features.avgResponseLatencyMs)}ms
- Speech Rate: ${features.avgSpeechRate} words per minute
- Silence Ratio: ${(features.silenceRatio * 100).toFixed(1)}%
- Overlap Duration: ${features.overlapDurationMs}ms
- Turn Count: ${features.turnCount}
- Average Turn Duration: ${features.avgTurnDurationMs}ms
- Per-Turn Latencies: [${features.perTurnLatencies.join(", ")}]ms

## Interruption Analysis
- Total Interruptions: ${features.totalInterruptions}
- Agent Interrupted Count: ${features.agentInterruptedCount} times
- Caller Interrupted Count: ${features.callerInterruptedCount} times
- Overall Interruption Rate: ${(features.interruptionRate * 100).toFixed(1)}%
- Agent Interruption Rate: ${(features.agentInterruptionRate * 100).toFixed(1)}%

## Transcription Confidence
- Average Confidence: ${(features.averageConfidence * 100).toFixed(1)}%
- Low Confidence Word Ratio: ${(features.lowConfidenceWordRatio * 100).toFixed(1)}%
- Agent Speech Confidence: ${(features.agentConfidence * 100).toFixed(1)}%
- Caller Speech Confidence: ${(features.callerConfidence * 100).toFixed(1)}%

## Evaluation Metric: ${params.metricName}
${params.metricRubric}

Use the audio analysis data above along with the conversation transcript to evaluate this voice quality metric.

Score this conversation from 1 to ${params.scoreRange} on the above metric.

You MUST respond with valid JSON only, no other text:
{"score": <number>, "reasoning": "<string>"}`;
}

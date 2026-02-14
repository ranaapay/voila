/**
 * Post-conversation processor for LiveKit voice sessions.
 *
 * Handles:
 * - Converting live transcript to conversation format
 * - Creating conversation record
 * - Running evaluation with content and voice metrics
 * - Saving evaluation results
 */

import { db } from "@/db";
import {
  livekitSessions,
  conversations,
  evaluations,
  evaluationScores,
  agents,
  scenarios,
  voiceTelemetry,
} from "@/db/schema";
import type { TranscriptTurn } from "@/db/schema/conversations";
import type { LiveTranscriptTurn } from "@/db/schema/livekit-sessions";
import { eq } from "drizzle-orm";
import { evaluateConversation, type MetricInput } from "@/lib/evaluation/engine";
import { calculateSessionSummary, calculateVoilaScore } from "@/lib/evaluation/voila-score";
import { runVoilaJudge } from "@/lib/evaluation/llm-judge-prompts";
import { transcribeAudio } from "@/lib/audio/deepgram";
import { extractAudioFeatures, type AudioFeatures } from "@/lib/audio/features";
import { analyzeSpeakers, suggestSpeakerMapping } from "@/lib/audio/speaker-mapping";
import {
  isR2Configured,
  downloadEgressByUrl,
  cleanupTempFile,
} from "@/lib/audio/r2-client";
import { finalizeTestRun } from "@/lib/runs/finalize";
import { createModuleLogger } from "@/lib/logging/logger";

const logger = createModuleLogger("Processor");

function canDownloadRecording(recordingUrl: string): boolean {
  // Public URLs can always be downloaded via HTTP
  if (recordingUrl.startsWith("http://") || recordingUrl.startsWith("https://")) {
    return true;
  }
  // Bare R2 keys require S3 API config
  return isR2Configured();
}

export interface ProcessingResult {
  conversationId: string;
  evaluationId: string;
  overallScore: number;
  passFail: boolean;
}

/**
 * Process a completed LiveKit session
 * Creates conversation record, runs evaluation, and saves results
 */
export async function processCompletedSession(
  sessionId: string
): Promise<ProcessingResult> {
  logger.info({ sessionId }, 'Processing session');

  // Fetch session with related data
  const session = await db.query.livekitSessions.findFirst({
    where: eq(livekitSessions.id, sessionId),
  });

  if (!session) {
    throw new Error(`Session not found: ${sessionId}`);
  }

  if (session.status !== "ended") {
    throw new Error(`Session is not ended (status: ${session.status})`);
  }

  // Get related agent and scenario
  const agent = session.agentId
    ? await db.query.agents.findFirst({
        where: eq(agents.id, session.agentId),
      })
    : null;

  const scenario = session.scenarioId
    ? await db.query.scenarios.findFirst({
        where: eq(scenarios.id, session.scenarioId),
      })
    : null;

  // Convert live transcript to conversation format
  const liveTranscript = (session.liveTranscript as LiveTranscriptTurn[]) || [];
  const transcript: TranscriptTurn[] = liveTranscript.map((turn) => ({
    role: turn.role,
    content: turn.content,
    timestamp: turn.timestamp,
  }));

  // Calculate duration if not already set
  const durationMs =
    session.durationMs ??
    (session.startedAt && session.endedAt
      ? new Date(session.endedAt).getTime() -
        new Date(session.startedAt).getTime()
      : null);

  // Check if conversation already exists (idempotency)
  if (session.conversationId) {
    const existingConversation = await db.query.conversations.findFirst({
      where: eq(conversations.id, session.conversationId),
    });

    if (existingConversation) {
      logger.info({ sessionId, conversationId: session.conversationId }, 'Conversation already exists');

      // Check for existing evaluation
      const existingEvaluation = await db.query.evaluations.findFirst({
        where: eq(evaluations.conversationId, session.conversationId),
      });

      if (existingEvaluation) {
        return {
          conversationId: session.conversationId,
          evaluationId: existingEvaluation.id,
          overallScore: existingEvaluation.overallScore ?? 0,
          passFail: existingEvaluation.passFail ?? false,
        };
      }
    }
  }

  // Create conversation record
  logger.info({ sessionId }, 'Creating conversation record');
  const [conversation] = await db
    .insert(conversations)
    .values({
      testRunId: session.testRunId,
      scenarioId: session.scenarioId,
      agentId: session.agentId,
      source: "livekit",
      livekitSessionId: sessionId,
      status: "completed",
      turnCount: transcript.length,
      stopReason: session.errorMessage ? "error" : "conversation_end",
      transcript,
      durationMs,
      tokensUsed: 0,
      costCents: 0,
    })
    .returning();

  // Link conversation to session
  await db
    .update(livekitSessions)
    .set({ conversationId: conversation.id })
    .where(eq(livekitSessions.id, sessionId));

  logger.info({ sessionId, conversationId: conversation.id }, 'Created conversation');

  // === Egress Recording Processing ===
  // Download composite room recording from R2, transcribe with Deepgram,
  // and extract audio features for voice metric evaluation
  let audioFeatures: AudioFeatures | null = null;
  let tempFilePath: string | null = null;

  if (session.recordingUrl && canDownloadRecording(session.recordingUrl)) {
    try {
      // Retry download with delay — the egress file may not be available in R2
      // immediately after the egress stop returns
      logger.info({ sessionId, recordingUrl: session.recordingUrl }, 'Downloading egress recording');
      const maxRetries = 5;
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          tempFilePath = await downloadEgressByUrl(session.recordingUrl);
          break;
        } catch (dlError) {
          if (attempt === maxRetries) throw dlError;
          const delayMs = attempt * 5_000; // 5s, 10s, 15s, 20s
          logger.warn({ sessionId, attempt, maxRetries, delayMs }, 'Download attempt failed, retrying');
          await new Promise((r) => setTimeout(r, delayMs));
        }
      }

      if (!tempFilePath) throw new Error("Download failed after all retries");

      logger.info({ sessionId }, 'Transcribing egress recording with Deepgram');
      const deepgramResult = await transcribeAudio(tempFilePath);

      logger.info({
        sessionId,
        words: deepgramResult.words.length,
        utterances: deepgramResult.utterances.length,
        durationSeconds: deepgramResult.durationSeconds,
      }, 'Deepgram result');

      logger.info({ sessionId }, 'Extracting audio features');
      const speakerStats = analyzeSpeakers(deepgramResult);
      // Use the live transcript to determine who spoke first (agent or caller)
      const firstSpeakerRole = liveTranscript.length > 0 ? liveTranscript[0].role : undefined;
      const speakerMapping = suggestSpeakerMapping(speakerStats, firstSpeakerRole);
      logger.info({
        sessionId,
        callerSpeaker: speakerMapping.caller,
        agentSpeaker: speakerMapping.agent,
        firstSpeakerRole: firstSpeakerRole ?? "unknown",
      }, 'Speaker mapping');
      audioFeatures = extractAudioFeatures(deepgramResult, speakerMapping);

      // Store audioFeatures on the conversation record
      await db
        .update(conversations)
        .set({ audioFeatures })
        .where(eq(conversations.id, conversation.id));

      logger.info({
        sessionId,
        avgResponseLatencyMs: Math.round(audioFeatures.avgResponseLatencyMs),
        turnCount: audioFeatures.turnCount,
        totalInterruptions: audioFeatures.totalInterruptions,
      }, 'Audio features extracted');
    } catch (error) {
      logger.error({ sessionId, error }, 'Egress processing failed (continuing without voice metrics)');
      // Don't fail the session — voice metrics are additive
    } finally {
      if (tempFilePath) cleanupTempFile(tempFilePath);
    }
  } else {
    if (!session.recordingUrl) {
      logger.info({ sessionId }, 'No recording URL — skipping voice analysis');
    } else {
      logger.info({ sessionId }, 'R2 not configured — skipping voice analysis');
    }
  }

  // Get all metrics for evaluation
  const allMetrics = await db.query.metrics.findMany();

  // Convert to MetricInput format
  const metricInputs: MetricInput[] = allMetrics.map((m) => ({
    name: m.name,
    rubric: m.rubric,
    scoreRange: m.scoreRange,
    category: m.category as "content" | "voice",
  }));

  // When audioFeatures is available, evaluate ALL metrics (content + voice).
  // Otherwise fall back to content-only evaluation.
  const metricsToEvaluate = audioFeatures
    ? metricInputs
    : metricInputs.filter((m) => m.category !== "voice");

  logger.info({
    sessionId,
    metricsCount: metricsToEvaluate.length,
    includesVoice: !!audioFeatures,
  }, 'Running evaluation');

  // Run evaluation
  const evalResult = await evaluateConversation({
    transcript,
    agentSystemPrompt: agent?.systemPrompt || "",
    scenario: scenario
      ? {
          personaDescription: scenario.personaDescription,
          goal: scenario.goal,
          successCriteria: scenario.successCriteria,
        }
      : undefined,
    metrics: metricsToEvaluate,
    audioFeatures: audioFeatures ?? undefined,
    passThreshold: agent?.passThreshold ?? 6.0,
  });

  logger.info({
    sessionId,
    overallScore: evalResult.overallScore,
    passFail: evalResult.passFail,
  }, 'Evaluation complete');

  // Save evaluation record
  const [evaluation] = await db
    .insert(evaluations)
    .values({
      conversationId: conversation.id,
      testRunId: session.testRunId,
      status: "completed",
      overallScore: evalResult.overallScore,
      passFail: evalResult.passFail,
      costCents: evalResult.totalCostCents,
      tokensUsed: evalResult.totalTokensUsed,
    })
    .returning();

  // Save individual metric scores
  for (const score of evalResult.scores) {
    await db.insert(evaluationScores).values({
      evaluationId: evaluation.id,
      metricName: score.metricName,
      score: score.score,
      reasoning: score.reasoning,
      maxScore: score.maxScore,
    });
  }

  logger.info({ sessionId, evaluationId: evaluation.id }, 'Saved evaluation');

  // Update conversation status
  await db
    .update(conversations)
    .set({
      status: "completed",
      tokensUsed: evalResult.totalTokensUsed,
      costCents: evalResult.totalCostCents,
    })
    .where(eq(conversations.id, conversation.id));

  // === Voila Score Calculation ===
  try {
    const telemetryRecord = await db.query.voiceTelemetry.findFirst({
      where: eq(voiceTelemetry.sessionId, sessionId),
    });

    if (telemetryRecord && telemetryRecord.turnTelemetry && telemetryRecord.turnTelemetry.length > 0) {
      logger.info({ sessionId }, 'Calculating Voila Score');

      // Calculate session summary from turn data
      const sessionSummary = calculateSessionSummary(telemetryRecord.turnTelemetry);

      // Save session summary
      await db.update(voiceTelemetry)
        .set({ sessionTelemetry: sessionSummary, updatedAt: new Date() })
        .where(eq(voiceTelemetry.id, telemetryRecord.id));

      // Build transcript from turn data for LLM judge
      const voilaTranscript = telemetryRecord.turnTelemetry
        .map(t => `${t.speaker}: ${t.transcript}`)
        .join('\n');

      // Get scenario goal
      const goal = scenario?.goal || scenario?.description || "Assist the caller";

      const llmScoresRaw = await runVoilaJudge(voilaTranscript, goal);

      // Convert LLM scores from 0-10 to 0-100 scale (calculateVoilaScore expects 0-100)
      const llmScores = {
        taskSuccess: llmScoresRaw.taskSuccess * 10,
        errorRecovery: llmScoresRaw.errorRecovery * 10,
        languageQuality: llmScoresRaw.languageQuality * 10,
        empathy: llmScoresRaw.empathy * 10,
        understanding: llmScoresRaw.understanding * 10,
      };

      // Calculate final Voila Score
      const voilaScore = calculateVoilaScore(sessionSummary, llmScores);
      logger.info({
        sessionId,
        overall: voilaScore.overall,
        grade: voilaScore.grade,
      }, 'Voila Score calculated');

      // Save Voila Score
      await db.update(voiceTelemetry)
        .set({ voilaScore: voilaScore, updatedAt: new Date() })
        .where(eq(voiceTelemetry.id, telemetryRecord.id));
    } else {
      logger.info({ sessionId }, 'No telemetry data, skipping Voila Score');
    }
  } catch (error) {
    logger.error({ sessionId, error }, 'Error calculating Voila Score');
    // Don't fail the session - Voila Score is additive
  }

  // Finalize the parent test run (aggregate scores, update status)
  if (session.testRunId) {
    await finalizeTestRun(session.testRunId);
  }

  return {
    conversationId: conversation.id,
    evaluationId: evaluation.id,
    overallScore: evalResult.overallScore,
    passFail: evalResult.passFail,
  };
}

/**
 * Process a failed session
 * Creates a failed conversation record without evaluation
 */
export async function processFailedSession(
  sessionId: string,
  error: string
): Promise<{ conversationId: string }> {
  logger.info({ sessionId, error }, 'Processing failed session');

  const session = await db.query.livekitSessions.findFirst({
    where: eq(livekitSessions.id, sessionId),
  });

  if (!session) {
    throw new Error(`Session not found: ${sessionId}`);
  }

  // Convert live transcript (if any)
  const liveTranscript = (session.liveTranscript as LiveTranscriptTurn[]) || [];
  const transcript: TranscriptTurn[] = liveTranscript.map((turn) => ({
    role: turn.role,
    content: turn.content,
    timestamp: turn.timestamp,
  }));

  // Create failed conversation record
  const [conversation] = await db
    .insert(conversations)
    .values({
      testRunId: session.testRunId,
      scenarioId: session.scenarioId,
      agentId: session.agentId,
      source: "livekit",
      livekitSessionId: sessionId,
      status: "failed",
      turnCount: transcript.length,
      stopReason: `error: ${error}`,
      transcript,
      durationMs: session.durationMs,
      tokensUsed: 0,
      costCents: 0,
    })
    .returning();

  // Link conversation to session
  await db
    .update(livekitSessions)
    .set({ conversationId: conversation.id })
    .where(eq(livekitSessions.id, sessionId));

  logger.info({ sessionId, conversationId: conversation.id }, 'Created failed conversation');

  // Finalize the parent test run (aggregate scores, update status)
  if (session.testRunId) {
    await finalizeTestRun(session.testRunId);
  }

  return { conversationId: conversation.id };
}

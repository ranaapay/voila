import { generateText } from "ai";
import { getModelClient } from "@/lib/llm/client";
import { callerModel } from "@/lib/llm/models";
import { buildCallerSystemPrompt } from "./caller-prompt";
import { calculateCost } from "./cost-tracker";
import { retryWithBackoff } from "@/lib/llm/retry";
import type { TranscriptTurn } from "@/db/schema/conversations";

export interface SimulationInput {
  agent: {
    systemPrompt: string;
    model: string;
    temperature: number | null;
  };
  scenario: {
    personaDescription: string;
    goal: string;
    successCriteria: string | null;
    initialMessage: string | null;
    maxTurns: number;
  };
}

export interface SimulationResult {
  transcript: TranscriptTurn[];
  turnCount: number;
  stopReason: "max_turns" | "conversation_end" | "error";
  totalTokensUsed: number;
  totalCostCents: number;
  durationMs: number;
  error?: string;
}

export async function runSimulation(
  input: SimulationInput
): Promise<SimulationResult> {
  const { agent, scenario } = input;
  const transcript: TranscriptTurn[] = [];
  let totalTokens = 0;
  let totalCost = 0;
  const startTime = Date.now();

  const callerSystem = buildCallerSystemPrompt(scenario);
  const agentSystem = agent.systemPrompt;

  // Message histories for each participant
  const callerMessages: Array<{ role: "user" | "assistant"; content: string }> =
    [];
  const agentMessages: Array<{ role: "user" | "assistant"; content: string }> =
    [];

  try {
    for (let turn = 0; turn < scenario.maxTurns; turn++) {
      // --- Caller turn ---
      let callerText: string;

      if (turn === 0 && scenario.initialMessage) {
        // Use the provided initial message for the first turn
        callerText = scenario.initialMessage;
      } else {
        const callerResult = await retryWithBackoff(() =>
          generateText({
            model: getModelClient(callerModel),
            system: callerSystem,
            messages: callerMessages,
          })
        );

        callerText = callerResult.text;
        const callerInput = callerResult.usage?.inputTokens ?? 0;
        const callerOutput = callerResult.usage?.outputTokens ?? 0;
        totalTokens += callerInput + callerOutput;
        totalCost += calculateCost(callerModel, callerInput, callerOutput);
      }

      transcript.push({
        role: "caller",
        content: callerText,
        timestamp: new Date().toISOString(),
      });

      // Check if the caller ended the conversation
      if (callerText.includes("[CONVERSATION_END]")) {
        return {
          transcript,
          turnCount: turn + 1,
          stopReason: "conversation_end",
          totalTokensUsed: totalTokens,
          totalCostCents: totalCost,
          durationMs: Date.now() - startTime,
        };
      }

      // Update message histories
      callerMessages.push({ role: "assistant", content: callerText });
      agentMessages.push({ role: "user", content: callerText });

      // --- Agent turn ---
      const agentResult = await retryWithBackoff(() =>
        generateText({
          model: getModelClient(agent.model),
          system: agentSystem,
          messages: agentMessages,
          temperature: agent.temperature ?? 0.7,
        })
      );

      const agentText = agentResult.text;
      const agentInput = agentResult.usage?.inputTokens ?? 0;
      const agentOutput = agentResult.usage?.outputTokens ?? 0;
      totalTokens += agentInput + agentOutput;
      totalCost += calculateCost(agent.model, agentInput, agentOutput);

      transcript.push({
        role: "agent",
        content: agentText,
        timestamp: new Date().toISOString(),
      });

      // Update message histories
      agentMessages.push({ role: "assistant", content: agentText });
      callerMessages.push({ role: "user", content: agentText });
    }

    return {
      transcript,
      turnCount: scenario.maxTurns,
      stopReason: "max_turns",
      totalTokensUsed: totalTokens,
      totalCostCents: totalCost,
      durationMs: Date.now() - startTime,
    };
  } catch (error) {
    return {
      transcript,
      turnCount: transcript.filter((t) => t.role === "caller").length,
      stopReason: "error",
      totalTokensUsed: totalTokens,
      totalCostCents: totalCost,
      durationMs: Date.now() - startTime,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

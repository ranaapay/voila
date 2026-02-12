import { generateWithFal, formatMessages } from "@/lib/llm/client";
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
        const { prompt, systemPrompt } = formatMessages(callerMessages, callerSystem);
        const callerResult = await retryWithBackoff(() =>
          generateWithFal({
            model: callerModel,
            prompt,
            systemPrompt,
          })
        );

        callerText = callerResult.text;
        totalTokens += callerResult.usage.totalTokens;
        totalCost += calculateCost(callerModel, callerResult.usage.promptTokens, callerResult.usage.completionTokens);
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
      const { prompt: agentPrompt, systemPrompt: agentSysPrompt } = formatMessages(agentMessages, agentSystem);
      const agentResult = await retryWithBackoff(() =>
        generateWithFal({
          model: agent.model,
          prompt: agentPrompt,
          systemPrompt: agentSysPrompt,
          temperature: agent.temperature ?? 0.7,
        })
      );

      const agentText = agentResult.text;
      totalTokens += agentResult.usage.totalTokens;
      totalCost += calculateCost(agent.model, agentResult.usage.promptTokens, agentResult.usage.completionTokens);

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

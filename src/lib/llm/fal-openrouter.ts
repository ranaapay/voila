/**
 * fal.ai OpenRouter LLM client.
 *
 * Simple HTTP wrapper around fal.ai's OpenRouter endpoint.
 * All LLM calls in the project go through this.
 */

const FAL_OPENROUTER_URL = "https://fal.run/openrouter/router";

interface FalOpenRouterOptions {
  model: string;
  prompt: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
}

interface FalOpenRouterResult {
  text: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    cost: number;
  };
}

/**
 * Generate text using fal.ai OpenRouter.
 */
export async function generateWithFal(
  options: FalOpenRouterOptions
): Promise<FalOpenRouterResult> {
  const apiKey = process.env.FAL_AI_API_KEY;
  if (!apiKey) {
    throw new Error("FAL_AI_API_KEY is required for fal.ai OpenRouter");
  }

  const body: Record<string, unknown> = {
    prompt: options.prompt,
    model: options.model,
  };

  if (options.systemPrompt) {
    body.system_prompt = options.systemPrompt;
  }
  if (options.temperature !== undefined) {
    body.temperature = options.temperature;
  }
  if (options.maxTokens !== undefined) {
    body.max_tokens = options.maxTokens;
  }

  const response = await fetch(FAL_OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Key ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `fal.ai OpenRouter error (${response.status}): ${errorText}`
    );
  }

  const data = await response.json();

  if (data.error) {
    throw new Error(`fal.ai OpenRouter model error: ${data.error}`);
  }

  return {
    text: data.output ?? "",
    usage: {
      promptTokens: data.usage?.prompt_tokens ?? 0,
      completionTokens: data.usage?.completion_tokens ?? 0,
      totalTokens: data.usage?.total_tokens ?? 0,
      cost: data.usage?.cost ?? 0,
    },
  };
}

/**
 * Format a messages array (system + user/assistant turns) into
 * fal.ai's flat prompt + system_prompt format.
 */
export function formatMessages(
  messages: Array<{ role: string; content: string }>,
  systemPrompt?: string
): { prompt: string; systemPrompt: string } {
  const parts: string[] = [];
  let system = systemPrompt || "";

  for (const msg of messages) {
    if (msg.role === "system") {
      system += (system ? "\n" : "") + msg.content;
    } else if (msg.role === "user" || msg.role === "caller") {
      parts.push(`User: ${msg.content}`);
    } else if (msg.role === "assistant" || msg.role === "agent") {
      parts.push(`Assistant: ${msg.content}`);
    }
  }

  return {
    prompt: parts.length > 0 ? parts.join("\n") : "",
    systemPrompt: system,
  };
}

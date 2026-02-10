import { createOpenAI } from "@ai-sdk/openai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";

const openai = process.env.OPENAI_API_KEY
  ? createOpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

const google = process.env.GOOGLE_API_KEY
  ? createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_API_KEY })
  : null;

const groq = process.env.GROQ_API_KEY
  ? createGroq({ apiKey: process.env.GROQ_API_KEY })
  : null;

export function getModelClient(modelId: string) {
  if (modelId.startsWith("gemini-")) {
    if (!google) {
      throw new Error(
        "GOOGLE_API_KEY environment variable is required for Gemini models. Add it to .env.local"
      );
    }
    return google(modelId);
  }

  if (modelId.startsWith("llama") || modelId.startsWith("mixtral") || modelId.startsWith("gemma")) {
    if (!groq) {
      throw new Error(
        "GROQ_API_KEY environment variable is required for Groq models. Add it to .env.local"
      );
    }
    return groq(modelId);
  }

  if (!openai) {
    throw new Error(
      "OPENAI_API_KEY environment variable is required for OpenAI models. Add it to .env.local"
    );
  }
  return openai(modelId);
}

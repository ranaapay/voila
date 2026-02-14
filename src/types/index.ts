import { z } from "zod";
import { modelIds } from "@/lib/llm/models";

// Agent schemas
export const createAgentSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().optional(),
  systemPrompt: z.string().min(1, "System prompt is required"),
  model: z.enum(modelIds).default("openai/gpt-4o-mini"),
  temperature: z.coerce.number().min(0).max(2).default(0.7),
  passThreshold: z.coerce.number().min(0).max(10).default(6.0),
  toolsConfig: z.any().optional(),
});

export type CreateAgentInput = z.infer<typeof createAgentSchema>;

// Scenario schemas
export const createScenarioSchema = z.object({
  agentId: z.string().min(1, "Agent is required"),
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().optional(),
  personaDescription: z
    .string()
    .min(1, "Persona description is required"),
  goal: z.string().min(1, "Goal is required"),
  successCriteria: z.string().optional(),
  initialMessage: z.string().optional(),
  maxTurns: z.coerce.number().int().min(1).max(100).default(20),
  tags: z.array(z.string()).default([]),
});

export type CreateScenarioInput = z.infer<typeof createScenarioSchema>;

// Metric schemas
export const createMetricSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().min(1, "Description is required"),
  rubric: z.string().min(1, "Rubric is required"),
  scoreRange: z.coerce.number().int().min(1).max(100).default(10),
});

export type CreateMetricInput = z.infer<typeof createMetricSchema>;

// Ingest API schemas
export const ingestConversationSchema = z.object({
  agentId: z.string().min(1, "Agent ID is required"),
  transcript: z
    .array(
      z.object({
        role: z.enum(["caller", "agent"]),
        content: z.string().min(1),
      })
    )
    .min(1, "Transcript must have at least one turn"),
  metadata: z
    .object({
      externalId: z.string().optional(),
      tags: z.array(z.string()).optional(),
    })
    .optional(),
  evaluate: z.boolean().default(true),
});

export type IngestConversationInput = z.infer<typeof ingestConversationSchema>;

export function buildJudgePrompt(params: {
  transcript: Array<{ role: string; content: string }>;
  agentSystemPrompt: string;
  scenarioContext?: {
    personaDescription: string;
    goal: string;
    successCriteria: string | null;
  };
  metricName: string;
  rubric: string;
  maxScore: number;
}): string {
  const transcriptText = params.transcript
    .map((t) => `${t.role.toUpperCase()}: ${t.content}`)
    .join("\n\n");

  const scenarioSection = params.scenarioContext
    ? `\n## Scenario Context
Caller Persona: ${params.scenarioContext.personaDescription}
Caller Goal: ${params.scenarioContext.goal}
${params.scenarioContext.successCriteria ? `Success Criteria: ${params.scenarioContext.successCriteria}` : ""}`
    : "";

  return `You are an expert evaluator scoring a voice AI agent's performance in a conversation.

## Agent's System Prompt
${params.agentSystemPrompt}
${scenarioSection}

## Conversation Transcript
${transcriptText}

## Evaluation Metric: ${params.metricName}
${params.rubric}

Score this conversation from 1 to ${params.maxScore} on the above metric.

You MUST respond with valid JSON only, no other text:
{"score": <number>, "reasoning": "<string>"}`;
}

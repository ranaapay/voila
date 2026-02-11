import { describe, it, expect } from "vitest";
import {
  VOILA_JUDGE_PROMPTS,
  parseJudgeScore,
  renderPrompt,
} from "../llm-judge-prompts";

describe("renderPrompt", () => {
  it("substitutes {transcript} and {goal} in taskSuccess prompt", () => {
    const result = renderPrompt(VOILA_JUDGE_PROMPTS.taskSuccess, {
      transcript: "Test transcript",
      goal: "Test goal",
    });
    expect(result).toContain("Test transcript");
    expect(result).toContain("Test goal");
    expect(result).not.toMatch(/\{transcript\}/);
    expect(result).not.toMatch(/\{goal\}/);
  });

  it("substitutes {transcript} in errorRecovery prompt", () => {
    const result = renderPrompt(VOILA_JUDGE_PROMPTS.errorRecovery, {
      transcript: "Error recovery transcript",
    });
    expect(result).toContain("Error recovery transcript");
    expect(result).not.toMatch(/\{transcript\}/);
  });

  it("substitutes {transcript} in languageQuality prompt", () => {
    const result = renderPrompt(VOILA_JUDGE_PROMPTS.languageQuality, {
      transcript: "Language quality transcript",
    });
    expect(result).toContain("Language quality transcript");
    expect(result).not.toMatch(/\{transcript\}/);
  });

  it("substitutes {transcript} in empathy prompt", () => {
    const result = renderPrompt(VOILA_JUDGE_PROMPTS.empathy, {
      transcript: "Empathy transcript",
    });
    expect(result).toContain("Empathy transcript");
    expect(result).not.toMatch(/\{transcript\}/);
  });

  it("leaves no unsubstituted {variables} in any prompt", () => {
    const vars = { transcript: "some transcript", goal: "some goal" };
    for (const [key, template] of Object.entries(VOILA_JUDGE_PROMPTS)) {
      const result = renderPrompt(template, vars);
      expect(result, `Prompt "${key}" has unsubstituted variables`).not.toMatch(
        /\{[a-zA-Z]+\}/
      );
    }
  });
});

describe("parseJudgeScore", () => {
  it('parses "7" as 7', () => {
    expect(parseJudgeScore("7")).toBe(7);
  });

  it('parses "7\\n" as 7', () => {
    expect(parseJudgeScore("7\n")).toBe(7);
  });

  it('parses "Score: 8" as 8', () => {
    expect(parseJudgeScore("Score: 8")).toBe(8);
  });

  it('returns default 5 for empty string ""', () => {
    expect(parseJudgeScore("")).toBe(5);
  });

  it("clamps 15 to 10", () => {
    expect(parseJudgeScore("15")).toBe(10);
  });

  it("clamps -3 to 0", () => {
    expect(parseJudgeScore("-3")).toBe(0);
  });

  it('parses "10" as 10', () => {
    expect(parseJudgeScore("10")).toBe(10);
  });

  it('parses "0" as 0', () => {
    expect(parseJudgeScore("0")).toBe(0);
  });
});

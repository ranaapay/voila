import { sampleAgent, sampleScenarios } from "./sample-data";

function setNativeValue(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
    element.tagName === "TEXTAREA"
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype,
    "value"
  )?.set;
  nativeInputValueSetter?.call(element, value);
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

function fillField(name: string, value: string) {
  const el = document.querySelector(`[name="${name}"]`);
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    setNativeValue(el, value);
    return true;
  }
  return false;
}

function checkAllCheckboxes(name: string) {
  const checkboxes = document.querySelectorAll<HTMLInputElement>(
    `input[type="checkbox"][name="${name}"]`
  );
  checkboxes.forEach((cb) => {
    if (!cb.checked) {
      cb.click();
    }
  });
  return checkboxes.length > 0;
}

export type AutoFillResult = { filled: boolean; message: string };

export function autoFillCurrentForm(pathname: string): AutoFillResult {
  // Agent forms
  if (pathname.match(/\/agents\/(new|[^/]+$)/)) {
    const data = sampleAgent;
    const filled = [
      fillField("name", data.name),
      fillField("description", data.description),
      fillField("systemPrompt", data.systemPrompt),
      fillField("temperature", data.temperature),
    ];
    if (filled.some(Boolean)) {
      return { filled: true, message: "Agent form filled with sample data" };
    }
    return { filled: false, message: "No agent form fields found on this page" };
  }

  // Scenario forms
  if (pathname.match(/\/scenarios\/(new|[^/]+$)/)) {
    const data = sampleScenarios[0];
    const filled = [
      fillField("name", data.name),
      fillField("description", data.description),
      fillField("personaDescription", data.personaDescription),
      fillField("goal", data.goal),
      fillField("successCriteria", data.successCriteria),
      fillField("initialMessage", data.initialMessage),
      fillField("maxTurns", data.maxTurns),
      fillField("tags", data.tags),
    ];
    if (filled.some(Boolean)) {
      return { filled: true, message: "Scenario form filled with sample data" };
    }
    return { filled: false, message: "No scenario form fields found on this page" };
  }

  // Test run form
  if (pathname.match(/\/runs\/new/)) {
    const today = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    fillField("name", `Test Run - ${today}`);
    checkAllCheckboxes("scenarioIds");
    return { filled: true, message: "Run form filled — select an agent manually" };
  }

  // Experiment form
  if (pathname.match(/\/experiments\/new/)) {
    const today = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    fillField("name", `Experiment - ${today}`);
    fillField("description", "Comparing agent performance across test runs");
    checkAllCheckboxes("runIds");
    return { filled: true, message: "Experiment form filled — all runs selected" };
  }

  return { filled: false, message: "No form found on this page" };
}

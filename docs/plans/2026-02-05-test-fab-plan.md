# Test FAB Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a floating action button with a quick actions menu for testers to auto-fill forms, seed data, run pipelines, and reset the database.

**Architecture:** A client-side FAB component in the dashboard layout, gated by `NEXT_PUBLIC_SHOW_TEST_FAB=true`. Form auto-fill uses DOM manipulation. Seed/reset operations call dedicated API routes that interact with the database directly.

**Tech Stack:** Next.js 16, React, Tailwind CSS, Drizzle ORM, shadcn/ui, lucide-react icons.

---

### Task 1: Sample data definitions

**Files:**
- Create: `src/components/test-fab/sample-data.ts`

**Step 1: Create sample data file**

```ts
export const sampleAgent = {
  name: "Pizza Order Assistant",
  description: "A voice agent that handles pizza orders over the phone",
  systemPrompt: `You are a friendly pizza order assistant for Mario's Pizza. Your job is to help customers place their orders over the phone.

You should:
- Greet the customer warmly
- Help them choose from the menu (pepperoni, margherita, hawaiian, veggie, meat lovers)
- Sizes: small ($8), medium ($12), large ($16)
- Ask about toppings, crust preferences, and extras (drinks, sides)
- Confirm the delivery address
- Repeat the full order back before confirming
- Provide an estimated delivery time (30-45 minutes)

Be conversational and helpful. If the customer is unsure, make suggestions.`,
  model: "gpt-4o-mini",
  temperature: "0.7",
};

export const sampleScenarios = [
  {
    name: "Simple pepperoni pizza order",
    description: "Customer calls to order a single pepperoni pizza for delivery",
    personaDescription:
      "A straightforward customer who knows exactly what they want — a large pepperoni pizza for delivery. They are polite but don't want to chat much.",
    goal: "Successfully place an order for a large pepperoni pizza with delivery to 123 Main St",
    successCriteria:
      "Agent confirms order details (large pepperoni), delivery address (123 Main St), and provides an estimated delivery time",
    initialMessage: "Hi, I'd like to order a pizza please",
    maxTurns: "15",
    tags: "pizza, simple, delivery",
  },
  {
    name: "Complex order with modifications",
    description:
      "Customer wants multiple pizzas with custom toppings and keeps changing their mind",
    personaDescription:
      "An indecisive customer ordering for a group. They want 3 pizzas but keep changing toppings and sizes. They also want drinks and a side.",
    goal: "Place an order for 3 customized pizzas, 2 drinks, and garlic bread for delivery to 456 Oak Ave",
    successCriteria:
      "Agent handles all modifications patiently, confirms the final order with all items and customizations, and provides delivery details",
    initialMessage: "Hey, I need to order a bunch of pizzas for a party tonight",
    maxTurns: "25",
    tags: "pizza, complex, modifications",
  },
  {
    name: "Complaint about previous order",
    description:
      "Customer calls to complain about a wrong order and wants a replacement",
    personaDescription:
      "A frustrated but reasonable customer. They received a Hawaiian pizza instead of the pepperoni they ordered. They want it fixed but aren't aggressive.",
    goal: "Get a replacement pepperoni pizza sent to 789 Elm St at no extra charge",
    successCriteria:
      "Agent acknowledges the mistake, apologizes, and arranges a free replacement pizza with correct order details",
    initialMessage:
      "Hi, I just received my pizza delivery and it's completely wrong",
    maxTurns: "15",
    tags: "pizza, complaint, replacement",
  },
];
```

**Step 2: Verify no TypeScript errors**

Run: `npx tsc --noEmit --pretty 2>&1 | head -20`
Expected: No errors related to sample-data.ts

---

### Task 2: Auto-fill logic

**Files:**
- Create: `src/components/test-fab/auto-fill.ts`

**Step 1: Create auto-fill utility**

This utility detects the current route and fills form fields via DOM manipulation. Key detail: for standard inputs/textareas, use the native value setter and dispatch events so React picks up the change. For the Radix Select, we need to programmatically click the trigger and then the item.

```ts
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
  const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    `[name="${name}"]`
  );
  if (el) {
    setNativeValue(el, value);
    return true;
  }
  return false;
}

async function fillSelect(name: string, value: string) {
  // Radix Select renders a hidden <select> or uses a button with data attributes
  // We need to find the trigger button near the hidden select and simulate selection
  const trigger = document.querySelector<HTMLButtonElement>(
    `button[id="${name}"], [name="${name}"] ~ button, select[name="${name}"]`
  );

  // For Radix UI Select: find the trigger by looking at the form structure
  // The hidden <select> has the name attribute
  const hiddenSelect = document.querySelector<HTMLSelectElement>(`select[name="${name}"]`);
  if (hiddenSelect) {
    // Radix uses a hidden native select - we can find the trigger nearby
    const selectRoot = hiddenSelect.closest('[data-slot="select"]') || hiddenSelect.parentElement;
    const triggerBtn = selectRoot?.querySelector('button[role="combobox"]') ||
      document.querySelector(`button[aria-label*="${name}"]`);

    if (triggerBtn) {
      (triggerBtn as HTMLElement).click();
      // Wait for the popover to open
      await new Promise((r) => setTimeout(r, 100));
      const option = document.querySelector<HTMLElement>(
        `[role="option"][data-value="${value}"]`
      );
      if (option) {
        option.click();
        return true;
      }
      // Close if we couldn't find the option
      (triggerBtn as HTMLElement).click();
    }
  }
  return false;
}

function checkAllScenarioCheckboxes() {
  const checkboxes = document.querySelectorAll<HTMLInputElement>(
    'input[type="checkbox"][name="scenarioIds"]'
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
    // Skip model select for now — it already defaults to gpt-4o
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
    checkAllScenarioCheckboxes();
    return { filled: true, message: "Run form filled — select an agent manually" };
  }

  return { filled: false, message: "No form found on this page" };
}
```

---

### Task 3: API routes (seed, seed-pipeline, reset)

**Files:**
- Create: `src/app/api/test/seed/route.ts`
- Create: `src/app/api/test/seed-pipeline/route.ts`
- Create: `src/app/api/test/reset/route.ts`

**Step 1: Create seed route**

`src/app/api/test/seed/route.ts`:

```ts
import { NextResponse } from "next/server";
import { db } from "@/db";
import { agents, scenarios } from "@/db/schema";

export async function POST() {
  if (process.env.NEXT_PUBLIC_SHOW_TEST_FAB !== "true") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [agent] = await db
    .insert(agents)
    .values({
      name: "Pizza Order Assistant",
      description: "A voice agent that handles pizza orders over the phone",
      systemPrompt: `You are a friendly pizza order assistant for Mario's Pizza. Your job is to help customers place their orders over the phone.

You should:
- Greet the customer warmly
- Help them choose from the menu (pepperoni, margherita, hawaiian, veggie, meat lovers)
- Sizes: small ($8), medium ($12), large ($16)
- Ask about toppings, crust preferences, and extras (drinks, sides)
- Confirm the delivery address
- Repeat the full order back before confirming
- Provide an estimated delivery time (30-45 minutes)

Be conversational and helpful. If the customer is unsure, make suggestions.`,
      model: "gpt-4o-mini",
      temperature: 0.7,
    })
    .returning();

  const scenarioData = [
    {
      name: "Simple pepperoni pizza order",
      description: "Customer calls to order a single pepperoni pizza for delivery",
      personaDescription:
        "A straightforward customer who knows exactly what they want — a large pepperoni pizza for delivery. They are polite but don't want to chat much.",
      goal: "Successfully place an order for a large pepperoni pizza with delivery to 123 Main St",
      successCriteria:
        "Agent confirms order details (large pepperoni), delivery address (123 Main St), and provides an estimated delivery time",
      initialMessage: "Hi, I'd like to order a pizza please",
      maxTurns: 15,
      tags: ["pizza", "simple", "delivery"],
    },
    {
      name: "Complex order with modifications",
      description:
        "Customer wants multiple pizzas with custom toppings and keeps changing their mind",
      personaDescription:
        "An indecisive customer ordering for a group. They want 3 pizzas but keep changing toppings and sizes. They also want drinks and a side.",
      goal: "Place an order for 3 customized pizzas, 2 drinks, and garlic bread for delivery to 456 Oak Ave",
      successCriteria:
        "Agent handles all modifications patiently, confirms the final order with all items and customizations, and provides delivery details",
      initialMessage: "Hey, I need to order a bunch of pizzas for a party tonight",
      maxTurns: 25,
      tags: ["pizza", "complex", "modifications"],
    },
    {
      name: "Complaint about previous order",
      description:
        "Customer calls to complain about a wrong order and wants a replacement",
      personaDescription:
        "A frustrated but reasonable customer. They received a Hawaiian pizza instead of the pepperoni they ordered. They want it fixed but aren't aggressive.",
      goal: "Get a replacement pepperoni pizza sent to 789 Elm St at no extra charge",
      successCriteria:
        "Agent acknowledges the mistake, apologizes, and arranges a free replacement pizza with correct order details",
      initialMessage:
        "Hi, I just received my pizza delivery and it's completely wrong",
      maxTurns: 15,
      tags: ["pizza", "complaint", "replacement"],
    },
  ];

  const createdScenarios = await db
    .insert(scenarios)
    .values(scenarioData)
    .returning();

  return NextResponse.json({
    agentId: agent.id,
    scenarioIds: createdScenarios.map((s) => s.id),
  });
}
```

**Step 2: Create seed-pipeline route**

`src/app/api/test/seed-pipeline/route.ts`:

```ts
import { NextResponse } from "next/server";
import { db } from "@/db";
import { agents, scenarios, testRuns, testRunScenarios } from "@/db/schema";

export async function POST() {
  if (process.env.NEXT_PUBLIC_SHOW_TEST_FAB !== "true") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Seed agent + scenarios (same data as seed route)
  const [agent] = await db
    .insert(agents)
    .values({
      name: "Pizza Order Assistant",
      description: "A voice agent that handles pizza orders over the phone",
      systemPrompt: `You are a friendly pizza order assistant for Mario's Pizza. Your job is to help customers place their orders over the phone.

You should:
- Greet the customer warmly
- Help them choose from the menu (pepperoni, margherita, hawaiian, veggie, meat lovers)
- Sizes: small ($8), medium ($12), large ($16)
- Ask about toppings, crust preferences, and extras (drinks, sides)
- Confirm the delivery address
- Repeat the full order back before confirming
- Provide an estimated delivery time (30-45 minutes)

Be conversational and helpful. If the customer is unsure, make suggestions.`,
      model: "gpt-4o-mini",
      temperature: 0.7,
    })
    .returning();

  const scenarioData = [
    {
      name: "Simple pepperoni pizza order",
      description: "Customer calls to order a single pepperoni pizza for delivery",
      personaDescription:
        "A straightforward customer who knows exactly what they want — a large pepperoni pizza for delivery. They are polite but don't want to chat much.",
      goal: "Successfully place an order for a large pepperoni pizza with delivery to 123 Main St",
      successCriteria:
        "Agent confirms order details (large pepperoni), delivery address (123 Main St), and provides an estimated delivery time",
      initialMessage: "Hi, I'd like to order a pizza please",
      maxTurns: 15,
      tags: ["pizza", "simple", "delivery"],
    },
    {
      name: "Complex order with modifications",
      description:
        "Customer wants multiple pizzas with custom toppings and keeps changing their mind",
      personaDescription:
        "An indecisive customer ordering for a group. They want 3 pizzas but keep changing toppings and sizes. They also want drinks and a side.",
      goal: "Place an order for 3 customized pizzas, 2 drinks, and garlic bread for delivery to 456 Oak Ave",
      successCriteria:
        "Agent handles all modifications patiently, confirms the final order with all items and customizations, and provides delivery details",
      initialMessage: "Hey, I need to order a bunch of pizzas for a party tonight",
      maxTurns: 25,
      tags: ["pizza", "complex", "modifications"],
    },
    {
      name: "Complaint about previous order",
      description:
        "Customer calls to complain about a wrong order and wants a replacement",
      personaDescription:
        "A frustrated but reasonable customer. They received a Hawaiian pizza instead of the pepperoni they ordered. They want it fixed but aren't aggressive.",
      goal: "Get a replacement pepperoni pizza sent to 789 Elm St at no extra charge",
      successCriteria:
        "Agent acknowledges the mistake, apologizes, and arranges a free replacement pizza with correct order details",
      initialMessage:
        "Hi, I just received my pizza delivery and it's completely wrong",
      maxTurns: 15,
      tags: ["pizza", "complaint", "replacement"],
    },
  ];

  const createdScenarios = await db
    .insert(scenarios)
    .values(scenarioData)
    .returning();

  // Create test run
  const [run] = await db
    .insert(testRuns)
    .values({
      name: `Pizza Agent Test - ${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`,
      agentId: agent.id,
      status: "pending",
      totalConversations: createdScenarios.length,
    })
    .returning();

  // Link scenarios
  await db.insert(testRunScenarios).values(
    createdScenarios.map((s) => ({
      testRunId: run.id,
      scenarioId: s.id,
    }))
  );

  // Trigger execution (fire and forget via internal fetch)
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  fetch(`${baseUrl}/api/runs/${run.id}/execute`, { method: "POST" }).catch(
    console.error
  );

  return NextResponse.json({ runId: run.id });
}
```

**Step 3: Create reset route**

`src/app/api/test/reset/route.ts`:

```ts
import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  evaluationScores,
  evaluations,
  conversations,
  testRunScenarios,
  testRuns,
  scenarios,
  agents,
} from "@/db/schema";

export async function POST() {
  if (process.env.NEXT_PUBLIC_SHOW_TEST_FAB !== "true") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await db.delete(evaluationScores);
  await db.delete(evaluations);
  await db.delete(conversations);
  await db.delete(testRunScenarios);
  await db.delete(testRuns);
  await db.delete(scenarios);
  await db.delete(agents);

  return NextResponse.json({ success: true });
}
```

---

### Task 4: FAB component

**Files:**
- Create: `src/components/test-fab/test-fab.tsx`

**Step 1: Create the FAB component**

A "use client" component with:
- A round main button (bottom-right fixed) with a `FlaskConical` icon (test tube)
- Click expands a vertical menu of 4 action buttons
- Click outside closes
- Each action calls the appropriate function and shows a toast
- Uses `usePathname()` for auto-fill route detection
- Uses `useRouter()` for redirect after seed-pipeline

```tsx
"use client";

import { useState, useRef, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  FlaskConical,
  Wand2,
  Database,
  Rocket,
  Trash2,
  X,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { autoFillCurrentForm } from "./auto-fill";

export function TestFAB() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleEscape);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  async function handleAutoFill() {
    const result = autoFillCurrentForm(pathname);
    if (result.filled) {
      toast.success(result.message);
    } else {
      toast.error(result.message);
    }
    setOpen(false);
  }

  async function handleSeed() {
    setLoading("seed");
    try {
      const res = await fetch("/api/test/seed", { method: "POST" });
      if (!res.ok) throw new Error("Seed failed");
      const data = await res.json();
      toast.success(`Created 1 agent and ${data.scenarioIds.length} scenarios`);
      router.refresh();
    } catch {
      toast.error("Failed to seed data");
    } finally {
      setLoading(null);
      setOpen(false);
    }
  }

  async function handleSeedPipeline() {
    setLoading("pipeline");
    try {
      const res = await fetch("/api/test/seed-pipeline", { method: "POST" });
      if (!res.ok) throw new Error("Pipeline seed failed");
      const data = await res.json();
      toast.success("Pipeline started — redirecting to run...");
      router.push(`/runs/${data.runId}`);
    } catch {
      toast.error("Failed to seed pipeline");
    } finally {
      setLoading(null);
      setOpen(false);
    }
  }

  async function handleReset() {
    if (!window.confirm("This will delete ALL agents, scenarios, runs, and evaluations. Are you sure?")) {
      return;
    }
    setLoading("reset");
    try {
      const res = await fetch("/api/test/reset", { method: "POST" });
      if (!res.ok) throw new Error("Reset failed");
      toast.success("All data deleted");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Failed to reset data");
    } finally {
      setLoading(null);
      setOpen(false);
    }
  }

  const actions = [
    {
      id: "fill",
      label: "Auto-fill form",
      icon: Wand2,
      onClick: handleAutoFill,
    },
    {
      id: "seed",
      label: "Seed sample data",
      icon: Database,
      onClick: handleSeed,
    },
    {
      id: "pipeline",
      label: "Seed & run pipeline",
      icon: Rocket,
      onClick: handleSeedPipeline,
    },
    {
      id: "reset",
      label: "Reset all data",
      icon: Trash2,
      onClick: handleReset,
      variant: "destructive" as const,
    },
  ];

  return (
    <div ref={menuRef} className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2">
      {open && (
        <div className="flex flex-col gap-2 mb-2">
          {actions.map((action) => (
            <button
              key={action.id}
              onClick={action.onClick}
              disabled={loading !== null}
              className={`flex items-center gap-3 rounded-full pl-4 pr-3 py-2.5 text-sm font-medium shadow-lg transition-all hover:scale-105 active:scale-95 disabled:opacity-50 ${
                action.variant === "destructive"
                  ? "bg-destructive text-destructive-foreground"
                  : "bg-primary text-primary-foreground"
              }`}
            >
              <span>{action.label}</span>
              {loading === action.id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <action.icon className="h-4 w-4" />
              )}
            </button>
          ))}
        </div>
      )}
      <Button
        size="icon"
        onClick={() => setOpen(!open)}
        className="h-14 w-14 rounded-full shadow-lg transition-transform hover:scale-110 active:scale-95"
      >
        {open ? <X className="h-6 w-6" /> : <FlaskConical className="h-6 w-6" />}
      </Button>
    </div>
  );
}
```

---

### Task 5: Wire up layout and env

**Files:**
- Modify: `src/app/(dashboard)/layout.tsx`
- Modify: `.env.example`

**Step 1: Add TestFAB to dashboard layout**

In `src/app/(dashboard)/layout.tsx`, import and render `<TestFAB />` conditionally:

```tsx
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Header } from "@/components/layout/header";
import { TestFAB } from "@/components/test-fab/test-fab";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <Header />
        <main className="flex-1 p-6">{children}</main>
      </SidebarInset>
      {process.env.NEXT_PUBLIC_SHOW_TEST_FAB === "true" && <TestFAB />}
    </SidebarProvider>
  );
}
```

**Step 2: Update .env.example**

Add to `.env.example`:

```
# Testing FAB — shows a floating action button for testers
NEXT_PUBLIC_SHOW_TEST_FAB=false
```

**Step 3: Build verification**

Run: `npm run build`
Expected: Build succeeds with no errors.

---

### Task 6: Manual smoke test

**Steps:**
1. Add `NEXT_PUBLIC_SHOW_TEST_FAB=true` to `.env`
2. Run `npm run dev`
3. Verify FAB appears bottom-right on all dashboard pages
4. Navigate to `/agents/new`, click FAB → Auto-fill — form fields populate
5. Navigate to `/scenarios/new`, click FAB → Auto-fill — form fields populate
6. Click FAB → Seed sample data — toast shows, data appears in agents/scenarios list
7. Click FAB → Seed & run pipeline — redirects to run page, run executes
8. Click FAB → Reset all data — confirmation dialog, then all data wiped
9. Remove `NEXT_PUBLIC_SHOW_TEST_FAB` or set to `false` — FAB disappears

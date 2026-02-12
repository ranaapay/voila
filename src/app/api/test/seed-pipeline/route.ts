import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { agents, scenarios, testRuns, testRunScenarios } from "@/db/schema";

export async function POST(req: NextRequest) {
  if (process.env.NEXT_PUBLIC_SHOW_TEST_FAB !== "true") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const model = body.model || "openai/gpt-4o-mini";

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
      model,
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

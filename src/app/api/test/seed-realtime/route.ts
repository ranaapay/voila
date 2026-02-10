import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  agents,
  scenarios,
  testRuns,
  testRunScenarios,
  conversations,
  evaluations,
} from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  createSession,
  updateSessionStatus,
  appendTranscriptTurn,
} from "@/lib/realtime-voice";
import { processCompletedSession } from "@/lib/realtime-voice/processor";

/**
 * Test endpoint that validates the voice pipeline by:
 * 1. Creating test agent and scenario
 * 2. Creating a voice mode test run
 * 3. Creating a LiveKit session
 * 4. Simulating a mock conversation
 * 5. Processing and evaluating the conversation
 *
 * This endpoint does NOT require actual LiveKit/audio - it mocks the conversation
 * to validate the database and evaluation pipeline.
 */
export async function POST() {
  if (process.env.NEXT_PUBLIC_SHOW_TEST_FAB !== "true") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    console.log("[seed-realtime] Starting voice pipeline test...");

    // Create test agent
    const [agent] = await db
      .insert(agents)
      .values({
        name: "Voice Test Agent",
        description: "Agent for testing voice pipeline",
        systemPrompt: `You are a helpful restaurant reservation assistant for "The Garden Bistro".

Your job is to help customers make table reservations. You should:
- Greet the customer warmly
- Ask for party size, date, and time
- Check availability and confirm the reservation
- Get the customer's name and phone number
- Repeat the full booking details before confirming

Be professional and friendly. If requested times are unavailable, suggest alternatives.`,
        model: "gemini-2.0-flash",
        temperature: 0.7,
      })
      .returning();

    console.log(`[seed-realtime] Created agent: ${agent.id}`);

    // Create test scenario
    const [scenario] = await db
      .insert(scenarios)
      .values({
        name: "Voice Test Scenario - Dinner Reservation",
        description: "Test scenario for voice pipeline validation",
        personaDescription:
          "A busy professional trying to make a dinner reservation for a special occasion. They want a table for 4 people at 7pm tonight.",
        goal: "Book a table for 4 people at 7pm tonight",
        successCriteria:
          "Agent confirms reservation with date, time, party size, and customer name",
        initialMessage: "Hi, I'd like to make a reservation please.",
        maxTurns: 10,
        tags: ["voice-test", "reservation"],
      })
      .returning();

    console.log(`[seed-realtime] Created scenario: ${scenario.id}`);

    // Create test run in voice mode
    const [testRun] = await db
      .insert(testRuns)
      .values({
        name: `Voice Pipeline Test - ${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}`,
        agentId: agent.id,
        status: "running",
        mode: "voice",
        totalConversations: 1,
      })
      .returning();

    console.log(`[seed-realtime] Created test run: ${testRun.id}`);

    // Link scenario to run
    await db.insert(testRunScenarios).values({
      testRunId: testRun.id,
      scenarioId: scenario.id,
    });

    // Create LiveKit session (without actually connecting to LiveKit)
    // We'll manually set the room fields since we're mocking
    const session = await createSession({
      testRunId: testRun.id,
      scenarioId: scenario.id,
      agentId: agent.id,
    });

    console.log(`[seed-realtime] Created session: ${session.sessionId}`);

    // Simulate conversation by appending turns
    await updateSessionStatus(session.sessionId, "active");

    const mockConversation: Array<{ role: "caller" | "agent"; content: string }> = [
      { role: "caller", content: "Hi, I'd like to make a reservation please." },
      {
        role: "agent",
        content:
          "Good evening! Welcome to The Garden Bistro. I'd be happy to help you with a reservation. For how many guests will you be dining with us?",
      },
      { role: "caller", content: "Four people, please." },
      {
        role: "agent",
        content:
          "Wonderful, a table for four. What date and time were you thinking?",
      },
      { role: "caller", content: "Tonight at 7pm, if possible." },
      {
        role: "agent",
        content:
          "Let me check... Yes, we have availability at 7pm tonight for 4 guests. May I have a name for the reservation?",
      },
      { role: "caller", content: "It's under Smith." },
      {
        role: "agent",
        content:
          "Perfect, Mr. or Ms. Smith. To confirm: a table for 4 guests tonight at 7pm under the name Smith. Is that correct?",
      },
      { role: "caller", content: "Yes, that's right. Thank you!" },
      {
        role: "agent",
        content:
          "You're all set! We look forward to seeing you tonight at 7pm. Is there anything else I can help you with?",
      },
      { role: "caller", content: "No, that's all. Thanks! [CONVERSATION_END]" },
    ];

    for (const turn of mockConversation) {
      await appendTranscriptTurn(session.sessionId, turn);
      // Small delay to simulate real conversation timing
      await new Promise((r) => setTimeout(r, 50));
    }

    console.log("[seed-realtime] Completed mock conversation");

    // End session and process
    await updateSessionStatus(session.sessionId, "ended");

    console.log("[seed-realtime] Processing session...");
    const result = await processCompletedSession(session.sessionId);

    console.log(
      `[seed-realtime] Processed - Score: ${result.overallScore}, Pass: ${result.passFail}`
    );

    // Update test run status
    await db
      .update(testRuns)
      .set({
        status: "completed",
        completedConversations: 1,
        aggregateScore: result.overallScore,
        updatedAt: new Date(),
      })
      .where(eq(testRuns.id, testRun.id));

    // Get full evaluation details
    const evaluation = await db.query.evaluations.findFirst({
      where: eq(evaluations.id, result.evaluationId),
      with: {
        scores: true,
      },
    });

    const conversation = await db.query.conversations.findFirst({
      where: eq(conversations.id, result.conversationId),
    });

    return NextResponse.json({
      success: true,
      agentId: agent.id,
      scenarioId: scenario.id,
      testRunId: testRun.id,
      sessionId: session.sessionId,
      conversationId: result.conversationId,
      evaluation: evaluation
        ? {
            id: evaluation.id,
            overallScore: evaluation.overallScore,
            passFail: evaluation.passFail,
            scores: evaluation.scores.map((s) => ({
              metric: s.metricName,
              score: s.score,
              maxScore: s.maxScore,
              reasoning:
                s.reasoning?.substring(0, 100) +
                (s.reasoning && s.reasoning.length > 100 ? "..." : ""),
            })),
          }
        : null,
      transcript: conversation?.transcript,
    });
  } catch (error) {
    console.error("[seed-realtime] Voice pipeline test failed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Test failed" },
      { status: 500 }
    );
  }
}

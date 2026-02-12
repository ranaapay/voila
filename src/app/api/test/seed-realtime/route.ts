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
        name: "Restoran Rezervasyon Asistanı",
        description: "Sesli test hattı için rezervasyon asistanı",
        systemPrompt: `Sen "Bahçe Bistro" restoranı için çalışan yardımsever bir rezervasyon asistanısın.

Görevin müşterilerin masa rezervasyonu yapmalarına yardımcı olmak. Yapman gerekenler:
- Müşteriyi sıcak bir şekilde karşıla
- Kişi sayısı, tarih ve saat sor
- Müsaitlik durumunu kontrol et ve rezervasyonu onayla
- Müşterinin adını ve telefon numarasını al
- Onaylamadan önce tüm rezervasyon detaylarını tekrarla

Profesyonel ve samimi ol. İstenen saatler müsait değilse alternatifler öner. Her zaman Türkçe konuş.`,
        model: "openai/gpt-4o-mini",
        temperature: 0.7,
      })
      .returning();

    console.log(`[seed-realtime] Created agent: ${agent.id}`);

    // Create test scenario
    const [scenario] = await db
      .insert(scenarios)
      .values({
        name: "Sesli Test - Akşam Yemeği Rezervasyonu",
        description: "Sesli test hattı doğrulaması için test senaryosu",
        personaDescription:
          "Özel bir akşam yemeği için rezervasyon yaptırmak isteyen yoğun bir profesyonel. Bu akşam saat 19:00 için 4 kişilik masa istiyor.",
        goal: "Bu akşam saat 19:00 için 4 kişilik masa rezervasyonu yapmak",
        successCriteria:
          "Asistan tarih, saat, kişi sayısı ve müşteri adıyla rezervasyonu onaylar",
        initialMessage: "Merhaba, rezervasyon yaptırmak istiyorum.",
        maxTurns: 10,
        tags: ["sesli-test", "rezervasyon"],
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
      { role: "caller", content: "Merhaba, rezervasyon yaptırmak istiyorum." },
      {
        role: "agent",
        content:
          "İyi akşamlar! Bahçe Bistro'ya hoş geldiniz. Rezervasyon konusunda size yardımcı olmaktan mutluluk duyarım. Kaç kişi olacaksınız?",
      },
      { role: "caller", content: "Dört kişi olacağız." },
      {
        role: "agent",
        content:
          "Harika, dört kişilik bir masa. Hangi tarih ve saati düşünüyorsunuz?",
      },
      { role: "caller", content: "Bu akşam saat 19:00, mümkünse." },
      {
        role: "agent",
        content:
          "Bir bakayım... Evet, bu akşam saat 19:00 için 4 kişilik yerimiz var. Rezervasyon hangi isim üzerine olacak?",
      },
      { role: "caller", content: "Yılmaz adına olsun." },
      {
        role: "agent",
        content:
          "Tamam, Yılmaz. Onaylıyorum: Bu akşam saat 19:00'da Yılmaz adına 4 kişilik masa. Doğru mu?",
      },
      { role: "caller", content: "Evet, doğru. Teşekkürler!" },
      {
        role: "agent",
        content:
          "Rezervasyonunuz tamamlandı! Bu akşam saat 19:00'da sizi bekliyoruz. Başka yardımcı olabileceğim bir konu var mı?",
      },
      { role: "caller", content: "Hayır, hepsi bu. Teşekkürler! [CONVERSATION_END]" },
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

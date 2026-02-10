import { NextRequest } from "next/server";
import { getSession } from "@/lib/realtime-voice";

/**
 * Server-Sent Events endpoint for real-time session updates.
 *
 * Streams events like:
 * - session_started: When the session becomes active
 * - turn_detected: When a new turn is added to the transcript
 * - turn_completed: When a turn is fully processed
 * - session_ended: When the session ends
 * - error: When an error occurs
 *
 * Usage:
 * const eventSource = new EventSource('/api/realtime/sessions/{sessionId}/events');
 * eventSource.onmessage = (event) => {
 *   const data = JSON.parse(event.data);
 *   console.log(data.type, data.payload);
 * };
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { sessionId } = await params;

  // Verify session exists
  const session = await getSession(sessionId);
  if (!session) {
    return new Response(
      JSON.stringify({ error: "Session not found" }),
      {
        status: 404,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  // Create SSE stream
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let lastTurnCount = session.turnCount;
      let lastStatus = session.status;
      let isActive = true;

      // Send initial state
      const initialEvent = {
        type: "connected",
        payload: {
          sessionId,
          status: session.status,
          turnCount: session.turnCount,
        },
      };
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify(initialEvent)}\n\n`)
      );

      // Poll for changes (every 500ms)
      const pollInterval = setInterval(async () => {
        if (!isActive) {
          clearInterval(pollInterval);
          return;
        }

        try {
          const currentSession = await getSession(sessionId);
          if (!currentSession) {
            const event = { type: "error", payload: { message: "Session not found" } };
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
            );
            isActive = false;
            clearInterval(pollInterval);
            controller.close();
            return;
          }

          // Check for status change
          if (currentSession.status !== lastStatus) {
            const event = {
              type:
                currentSession.status === "active"
                  ? "session_started"
                  : currentSession.status === "ended"
                    ? "session_ended"
                    : currentSession.status === "failed"
                      ? "error"
                      : "status_changed",
              payload: {
                status: currentSession.status,
                previousStatus: lastStatus,
                conversationId: currentSession.conversationId,
                errorMessage: currentSession.errorMessage,
              },
            };
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
            );
            lastStatus = currentSession.status;

            // Close stream on terminal states
            if (
              currentSession.status === "ended" ||
              currentSession.status === "failed"
            ) {
              isActive = false;
              clearInterval(pollInterval);
              controller.close();
              return;
            }
          }

          // Check for new turns
          if (currentSession.turnCount > lastTurnCount) {
            const transcript = (currentSession.liveTranscript as Array<{
              role: string;
              content: string;
              timestamp: string;
            }>) || [];

            // Send events for new turns
            for (let i = lastTurnCount; i < currentSession.turnCount; i++) {
              const turn = transcript[i];
              if (turn) {
                const event = {
                  type: "turn_completed",
                  payload: {
                    turnIndex: i,
                    role: turn.role,
                    content: turn.content,
                    timestamp: turn.timestamp,
                    turnCount: currentSession.turnCount,
                  },
                };
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
                );
              }
            }
            lastTurnCount = currentSession.turnCount;
          }
        } catch (error) {
          console.error("[SSE] Error polling session:", error);
          const event = {
            type: "error",
            payload: {
              message: error instanceof Error ? error.message : "Unknown error",
            },
          };
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
          );
        }
      }, 500);

      // Cleanup on client disconnect
      _request.signal.addEventListener("abort", () => {
        isActive = false;
        clearInterval(pollInterval);
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

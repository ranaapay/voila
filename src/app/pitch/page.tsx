"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { MermaidDiagram } from "@/components/mermaid-diagram";

// ═══════════════════════════════════════════════════════════════════════════
// VOILA HACKATHON PITCH DECK v3
// Voice AI Testing Platform - Powered by Freya AI & fal.ai
// Full Mermaid diagrams + detailed technical implementation
// ═══════════════════════════════════════════════════════════════════════════

const animationStyles = `
  @keyframes float {
    0%, 100% { transform: translateY(0px); }
    50% { transform: translateY(-10px); }
  }
  @keyframes pulse-glow {
    0%, 100% { box-shadow: 0 0 20px rgba(0, 255, 204, 0.3); }
    50% { box-shadow: 0 0 40px rgba(0, 255, 204, 0.6); }
  }
  @keyframes slide-up {
    0% { opacity: 0; transform: translateY(30px); }
    100% { opacity: 1; transform: translateY(0); }
  }
  @keyframes slide-in-left {
    0% { opacity: 0; transform: translateX(-30px); }
    100% { opacity: 1; transform: translateX(0); }
  }
  @keyframes scale-in {
    0% { opacity: 0; transform: scale(0.9); }
    100% { opacity: 1; transform: scale(1); }
  }
  @keyframes bounce-in {
    0% { opacity: 0; transform: scale(0.3); }
    50% { transform: scale(1.05); }
    70% { transform: scale(0.9); }
    100% { opacity: 1; transform: scale(1); }
  }
  @keyframes gradient-shift {
    0% { background-position: 0% 50%; }
    50% { background-position: 100% 50%; }
    100% { background-position: 0% 50%; }
  }
  @keyframes typing {
    from { width: 0; }
    to { width: 100%; }
  }
  @keyframes blink-caret {
    from, to { border-color: transparent; }
    50% { border-color: #00ffcc; }
  }
  .animate-float { animation: float 3s ease-in-out infinite; }
  .animate-pulse-glow { animation: pulse-glow 2s ease-in-out infinite; }
  .animate-slide-up { animation: slide-up 0.6s ease-out forwards; }
  .animate-slide-in-left { animation: slide-in-left 0.6s ease-out forwards; }
  .animate-scale-in { animation: scale-in 0.5s ease-out forwards; }
  .animate-bounce-in { animation: bounce-in 0.6s ease-out forwards; }
  .animate-gradient {
    background-size: 200% 200%;
    animation: gradient-shift 3s ease infinite;
  }
  .stagger-1 { animation-delay: 0.1s; opacity: 0; }
  .stagger-2 { animation-delay: 0.2s; opacity: 0; }
  .stagger-3 { animation-delay: 0.3s; opacity: 0; }
  .stagger-4 { animation-delay: 0.4s; opacity: 0; }
  .stagger-5 { animation-delay: 0.5s; opacity: 0; }
  .stagger-6 { animation-delay: 0.6s; opacity: 0; }
  .hover-lift { transition: transform 0.3s ease, box-shadow 0.3s ease; }
  .hover-lift:hover { transform: translateY(-5px); box-shadow: 0 10px 30px rgba(0,0,0,0.3); }
  .hover-glow:hover { box-shadow: 0 0 30px rgba(0, 255, 204, 0.4); }
  .mermaid-container svg {
    max-width: 100%;
    height: auto;
  }
`;

export default function PitchPage() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);

  const goToSlide = useCallback((index: number) => {
    if (index >= 0 && index < 13 && !isAnimating) {
      setIsAnimating(true);
      setCurrentSlide(index);
      setTimeout(() => setIsAnimating(false), 400);
    }
  }, [isAnimating]);


  const nextSlide = useCallback(() => goToSlide(currentSlide + 1), [currentSlide, goToSlide]);
  const prevSlide = useCallback(() => goToSlide(currentSlide - 1), [currentSlide, goToSlide]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        nextSlide();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        prevSlide();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [nextSlide, prevSlide]);

  const touchStartRef = useRef<number>(0);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = e.touches[0].clientY;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    const diff = touchStartRef.current - e.changedTouches[0].clientY;
    if (Math.abs(diff) > 50) diff > 0 ? nextSlide() : prevSlide();
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // MERMAID DIAGRAMS
  // ═══════════════════════════════════════════════════════════════════════════

  const systemArchitectureDiagram = `
flowchart TB
    subgraph NEXTJS["🖥️ Next.js Orchestrator"]
        SM["Session Manager<br/>Creates rooms, spawns agents"]
        API1["/api/realtime/agent/config"]
        API2["/api/realtime/agent/scenario"]
        API3["/api/realtime/agent/transcript"]
        API4["/api/realtime/telemetry"]
    end

    subgraph SUPPORT["🎧 Support Agent (Python)"]
        SA_STT["Freya STT<br/>whisper-trt Turkish"]
        SA_LLM["fal.ai gpt-4o-mini<br/>Streaming"]
        SA_TTS["Freya TTS<br/>ali voice"]
        SA_VAD["Silero VAD<br/>0.5s silence"]
    end

    subgraph CALLER["📞 Caller Agent (Python)"]
        CA_STT["Freya STT<br/>whisper-trt Turkish"]
        CA_LLM["fal.ai gpt-4o-mini<br/>Streaming"]
        CA_TTS["Freya TTS<br/>zeynep voice"]
        CA_VAD["Silero VAD<br/>0.5s silence"]
    end

    subgraph LIVEKIT["🔊 LiveKit Room"]
        AUDIO["48kHz PCM Audio<br/>20ms frames"]
        DATA["Data Channel<br/>Turn signals + UUID dedup"]
        EGRESS["Egress Recording<br/>R2/S3 storage"]
    end

    SM --> |"spawn"| SUPPORT
    SM --> |"spawn"| CALLER
    SUPPORT --> |"config"| API1
    CALLER --> |"scenario"| API2
    SUPPORT --> |"transcript"| API3
    CALLER --> |"telemetry"| API4
    SUPPORT <--> LIVEKIT
    CALLER <--> LIVEKIT
`;

  const sessionSequenceDiagram = `
sequenceDiagram
    participant UI as Frontend
    participant API as Next.js API
    participant LK as LiveKit
    participant SA as Support Agent
    participant CA as Caller Agent

    UI->>API: POST /sessions/create
    API->>LK: createRoom(voila-test-xxx)
    LK-->>API: roomSid, roomName

    Note over API: Generate JWT tokens

    API->>SA: spawn({sessionId, token})
    SA->>API: GET /agent/config
    API-->>SA: systemPrompt, context
    SA->>LK: Connect + Publish audio

    Note over API: Wait 200ms

    API->>CA: spawn({sessionId, token})
    CA->>API: GET /agent/scenario
    API-->>CA: persona, goal, initialMsg
    CA->>CA: Pre-synthesize initial message
    CA->>LK: Connect + Publish audio

    SA->>CA: DATA: RESPONDER_READY:uuid
    CA->>CA: Wait for READY signal

    Note over SA,CA: Conversation Begins

    CA->>SA: DATA: CALLER_SPEAKING
    CA->>LK: Stream TTS audio
    CA->>SA: DATA: CALLER_TURN_DONE
`;

  const turnTakingStateDiagram = `
stateDiagram-v2
    [*] --> IDLE: Agent starts

    IDLE --> LISTENING: VAD enabled
    LISTENING --> PROCESSING: VAD END_OF_SPEECH

    state PROCESSING {
        [*] --> WAIT_TURN
        WAIT_TURN --> STT: other_speaking.wait()
        STT --> CORRECTION: Raw text
        CORRECTION --> LLM: Corrected text
        LLM --> TTS: Stream tokens
    }

    PROCESSING --> SPEAKING: First TTS chunk
    SPEAKING --> COOLDOWN: All audio sent

    state SPEAKING {
        [*] --> MUTE_VAD
        MUTE_VAD --> SIGNAL_SPEAKING
        SIGNAL_SPEAKING --> STREAM_AUDIO
        STREAM_AUDIO --> SIGNAL_DONE
    }

    COOLDOWN --> IDLE: 0.3s delay
`;

  const sttCorrectionDiagram = `
flowchart LR
    subgraph INPUT["🎤 Raw STT"]
        RAW["merbaba bir pisa siperişi"]
    end

    subgraph FEWSHOT["📝 Few-Shot Prompt"]
        EX1["User: Merbaba bodrimda<br/>Asst: Merhaba Bodrum'da"]
        EX2["User: konardırmak istiyorsunuz<br/>Asst: konaklamak istiyorsunuz"]
        EX3["User: {raw_input}"]
    end

    subgraph CHAIN["⛓️ Provider Chain"]
        P1["1️⃣ Gemini Flash<br/>100-200ms • 95%"]
        P2["2️⃣ GPT-4o-mini<br/>200-300ms • 90%"]
        P3["3️⃣ Groq 70B<br/>300-400ms • 85%"]
        P1 --> |"fail"| P2
        P2 --> |"fail"| P3
    end

    subgraph OUTPUT["✅ Corrected"]
        FIXED["merhaba bir pizza siparişi"]
    end

    INPUT --> FEWSHOT
    FEWSHOT --> CHAIN
    CHAIN --> OUTPUT
`;

  const warmupDiagram = `
flowchart TB
    subgraph STARTUP["🚀 Worker Startup"]
        PRE["Pre-warm STT + TTS<br/>before accepting jobs"]
    end

    subgraph KEEPALIVE["🔥 Keepalive Thread"]
        LOOP["Every 3 min:<br/>Ping fal.ai endpoints"]
        TTS_PING["TTS: stream('test')"]
        STT_PING["STT: transcribe(silence)"]
        LOOP --> TTS_PING
        LOOP --> STT_PING
    end

    subgraph PERJOB["📋 Per-Job Check"]
        CHECK["Quick warm validation<br/>before each session"]
    end

    subgraph RESULT["⚡ Result"]
        COLD["❌ Cold: 6000ms"]
        WARM["✅ Warm: 200ms"]
    end

    STARTUP --> KEEPALIVE
    KEEPALIVE --> PERJOB
    PRE --> |"First job ready"| WARM
    LOOP --> |"GPU stays hot"| WARM
    CHECK --> |"Validated"| WARM
`;

  // ═══════════════════════════════════════════════════════════════════════════
  // SLIDES
  // ═══════════════════════════════════════════════════════════════════════════

  const slides = [
    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 1: Title
    // ─────────────────────────────────────────────────────────────────────────
    <div key="title" className="flex flex-col items-center justify-center h-full text-center px-6 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-lcd-teal/5 via-transparent to-purple-500/5 animate-gradient" />
      {[...Array(6)].map((_, i) => (
        <div
          key={i}
          className="absolute w-2 h-2 rounded-full bg-lcd-teal/30 animate-float"
          style={{
            left: `${15 + i * 15}%`,
            top: `${20 + (i % 3) * 25}%`,
            animationDelay: `${i * 0.5}s`,
            animationDuration: `${3 + i * 0.5}s`,
          }}
        />
      ))}

      <div className="glass-bezel p-6 md:p-8 mb-6 animate-bounce-in animate-pulse-glow relative z-10">
        <div className="lcd-panel px-8 md:px-16 py-6 md:py-10">
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-black tracking-tight text-lcd-ink">
            VOILA
          </h1>
          <div className="mt-2 text-sm md:text-lg font-mono text-lcd-ink/80 tracking-widest">
            AI AGENT TESTING PLATFORM
          </div>
        </div>
      </div>

      <h2 className="text-xl md:text-2xl lg:text-3xl font-semibold text-foreground mb-4 max-w-2xl animate-slide-up stagger-2 relative z-10">
        Test Your Voice AI Before Your Customers Do
      </h2>

      <p className="text-sm md:text-base text-muted-foreground mb-6 max-w-xl animate-slide-up stagger-3 relative z-10">
        Double-agent architecture with hybrid turn-taking,
        sub-second latency, and comprehensive telemetry
      </p>

      <div className="flex flex-wrap justify-center gap-3 mb-6 relative z-10">
        {[
          { name: "Freya STT/TTS", sponsor: true },
          { name: "fal.ai Inference", sponsor: true },
          { name: "LiveKit Realtime", sponsor: false },
        ].map((tech, i) => (
          <div
            key={tech.name}
            className={`glass-card px-4 py-2 flex items-center gap-2 hover-lift hover-glow animate-slide-up stagger-${i + 4}`}
          >
            <span className={`led ${tech.sponsor ? "led-teal" : "led-active"}`} />
            <span className="text-xs md:text-sm font-medium">{tech.name}</span>
          </div>
        ))}
      </div>

      <div className="lcd-badge px-4 py-2 animate-scale-in stagger-6 relative z-10">
        <span className="led led-teal led-pulse" />
        <span className="text-xs">Voice AI Hackathon 2025 • Freya AI × fal.ai • $10K Prize</span>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 2: Problem - Turn Overlap
    // ─────────────────────────────────────────────────────────────────────────
    <div key="problem" className="h-full p-6 md:p-8 overflow-auto relative">
      <div className="absolute inset-0 bg-gradient-to-br from-red-500/5 via-transparent to-transparent pointer-events-none" />

      <h2 className="hw-section-title mb-4 animate-slide-up relative z-10">The Voice AI Turn-Taking Problem</h2>

      <div className="grid md:grid-cols-2 gap-4 mb-4 relative z-10">
        <div className="glass-card p-4 border-l-4 border-destructive animate-slide-in-left stagger-1">
          <h3 className="font-semibold text-sm mb-3 text-destructive">Without Turn Coordination</h3>
          <div className="font-mono text-[10px] bg-black/40 p-3 rounded space-y-2">
            <div className="flex items-start gap-2">
              <span className="text-lcd-teal shrink-0">AGENT:</span>
              <span>&quot;Merhaba!&quot;</span>
            </div>
            <div className="text-destructive text-[9px]">
              ↑ 300ms gap — VAD triggers END_OF_SPEECH
            </div>
            <div className="flex items-start gap-2">
              <span className="text-led-active shrink-0">CALLER:</span>
              <span className="text-destructive">INTERRUPTS! &quot;Bir pizza—&quot; ❌</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-lcd-teal shrink-0">AGENT:</span>
              <span>&quot;...size nasıl yardımcı olabilirim?&quot;</span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            VAD can&apos;t distinguish sentence gaps from turn endings
          </p>
        </div>

        <div className="glass-card p-4 animate-slide-in-left stagger-2">
          <h3 className="font-semibold text-sm mb-3">Industry Problem Stats</h3>
          <div className="space-y-3">
            {[
              { value: "15-20%", label: "Turn overlap rate (typical)", color: "text-destructive" },
              { value: "~60%", label: "Turkish STT accuracy (raw Whisper)", color: "text-destructive" },
              { value: "6+ sec", label: "TTS cold start latency", color: "text-destructive" },
            ].map((stat, i) => (
              <div key={i} className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{stat.label}</span>
                <span className={`text-lg font-bold ${stat.color}`}>{stat.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="glass-bezel p-4 animate-scale-in stagger-3 relative z-10">
        <h3 className="hw-section-title text-xs mb-3">Why Testing Voice AI is Hard</h3>
        <div className="grid md:grid-cols-4 gap-3 text-xs">
          {[
            { icon: "👥", title: "Manual doesn't scale", desc: "QA teams can't test thousands of scenarios" },
            { icon: "⏱️", title: "Latency invisible", desc: "No visibility into VAD/STT/LLM/TTS breakdown" },
            { icon: "🇹🇷", title: "Turkish challenges", desc: "Agglutinative morphology, limited TTS" },
            { icon: "📊", title: "No objective eval", desc: "Inconsistent scoring for quality" },
          ].map((item, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="text-lg">{item.icon}</span>
              <div>
                <span className="font-semibold text-foreground block">{item.title}</span>
                <span className="text-muted-foreground">{item.desc}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 3: System Architecture
    // ─────────────────────────────────────────────────────────────────────────
    <div key="architecture" className="h-full p-4 md:p-6 overflow-auto relative">
      <div className="absolute inset-0 bg-gradient-to-br from-lcd-teal/5 via-transparent to-purple-500/5 animate-gradient pointer-events-none" />

      <h2 className="hw-section-title mb-3 animate-slide-up relative z-10">System Architecture</h2>

      <div className="glass-bezel p-3 animate-scale-in stagger-1 relative z-10">
        <MermaidDiagram chart={systemArchitectureDiagram} className="max-h-[55vh]" />
      </div>

      <div className="grid grid-cols-3 gap-2 mt-3 relative z-10">
        {[
          { label: "Orchestrator", desc: "Session lifecycle + API routes", color: "border-lcd-teal" },
          { label: "Dual Agents", desc: "Caller (test) vs Support (UT)", color: "border-led-active" },
          { label: "LiveKit", desc: "48kHz audio + data channel", color: "border-purple-500" },
        ].map((item, i) => (
          <div key={i} className={`glass-card p-2 border-t-2 ${item.color} animate-slide-up stagger-${i + 2}`}>
            <div className="font-semibold text-xs">{item.label}</div>
            <div className="text-[10px] text-muted-foreground">{item.desc}</div>
          </div>
        ))}
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 4: Session Creation Sequence
    // ─────────────────────────────────────────────────────────────────────────
    <div key="session" className="h-full p-4 md:p-6 overflow-auto relative">
      <h2 className="hw-section-title mb-3 animate-slide-up relative z-10">Session Creation Flow</h2>

      <div className="glass-bezel p-3 animate-scale-in stagger-1 relative z-10">
        <MermaidDiagram chart={sessionSequenceDiagram} className="max-h-[55vh]" />
      </div>

      <div className="grid grid-cols-4 gap-2 mt-3 relative z-10">
        {[
          { step: "1", label: "Create Room", time: "~50ms" },
          { step: "2", label: "Spawn Support", time: "~200ms" },
          { step: "3", label: "Spawn Caller", time: "~200ms" },
          { step: "4", label: "Handshake", time: "~100ms" },
        ].map((item, i) => (
          <div key={i} className={`glass-card p-2 text-center animate-bounce-in stagger-${i + 2}`}>
            <div className="w-6 h-6 rounded-full bg-lcd-teal/20 mx-auto mb-1 flex items-center justify-center text-xs font-bold text-lcd-teal">
              {item.step}
            </div>
            <div className="text-xs font-medium">{item.label}</div>
            <div className="text-[10px] text-muted-foreground">{item.time}</div>
          </div>
        ))}
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 5: Voice Pipeline Timeline
    // ─────────────────────────────────────────────────────────────────────────
    <div key="pipeline" className="h-full p-4 md:p-6 overflow-auto relative">
      <h2 className="hw-section-title mb-3 animate-slide-up relative z-10">Voice Pipeline: 1000ms Response</h2>

      <div className="glass-bezel p-4 mb-3 animate-scale-in stagger-1 relative z-10">
        <div className="space-y-2">
          {[
            { label: "VAD End", start: 0, width: 0, color: "bg-gray-500", time: "0ms" },
            { label: "STT (Freya)", start: 0, width: 30, color: "bg-blue-500", time: "0-300ms" },
            { label: "Correction", start: 30, width: 10, color: "bg-purple-500", time: "300-400ms" },
            { label: "LLM Stream", start: 40, width: 40, color: "bg-orange-500", time: "400-800ms" },
            { label: "TTS (warm)", start: 80, width: 20, color: "bg-lcd-teal", time: "800-1000ms" },
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="w-20 text-xs text-right text-muted-foreground shrink-0">{item.label}</div>
              <div className="flex-1 h-6 bg-black/40 rounded relative">
                <div
                  className={`absolute h-full ${item.color} rounded transition-all duration-500`}
                  style={{ left: `${item.start}%`, width: `${item.width}%` }}
                />
                {item.start === 60 && (
                  <div className="absolute left-[60%] top-0 h-full w-0.5 bg-led-active" title="First Token" />
                )}
              </div>
              <div className="w-20 text-[10px] text-muted-foreground shrink-0">{item.time}</div>
            </div>
          ))}
        </div>
        <div className="flex justify-between mt-3 text-[9px] text-muted-foreground">
          <span>0ms</span>
          <span>200ms</span>
          <span>400ms</span>
          <span>600ms (TTFT)</span>
          <span>800ms</span>
          <span className="text-lcd-teal font-bold">1000ms ✅</span>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2 relative z-10">
        {[
          { icon: "🎤", label: "Freya STT", desc: "whisper-trt", time: "~300ms", sponsor: true },
          { icon: "✨", label: "Correction", desc: "Gemini few-shot", time: "~100ms", sponsor: false },
          { icon: "🧠", label: "fal.ai LLM", desc: "gpt-4o-mini", time: "200ms TTFT", sponsor: true },
          { icon: "🔊", label: "Freya TTS", desc: "PCM stream", time: "~200ms", sponsor: true },
        ].map((item, i) => (
          <div key={i} className={`glass-card p-2 text-center animate-slide-up stagger-${i + 2} ${item.sponsor ? "border border-lcd-teal/30" : ""}`}>
            <div className="text-lg mb-1">{item.icon}</div>
            <div className={`text-xs font-semibold ${item.sponsor ? "text-lcd-teal" : ""}`}>{item.label}</div>
            <div className="text-[9px] text-muted-foreground">{item.desc}</div>
            <div className="lcd-badge mt-1 text-[8px]">{item.time}</div>
          </div>
        ))}
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 6: Turn-Taking State Machine
    // ─────────────────────────────────────────────────────────────────────────
    <div key="turn-taking" className="h-full p-4 md:p-6 overflow-auto relative">
      <h2 className="hw-section-title mb-3 animate-slide-up relative z-10">Hybrid Turn-Taking: 3-Layer Defense</h2>

      <div className="grid md:grid-cols-3 gap-3 mb-3 relative z-10">
        {[
          {
            layer: "1",
            title: "Turn Signaling",
            desc: "Data channel with UUID dedup",
            code: "CALLER_SPEAKING\nCALLER_TURN_DONE\nRESPONDER_READY:{uuid}",
          },
          {
            layer: "2",
            title: "VAD Muting",
            desc: "Don't process own audio echo",
            code: "listening_enabled.clear()\n# speak...\nlistening_enabled.set()",
          },
          {
            layer: "3",
            title: "Turn Waiting",
            desc: "Wait for explicit TURN_DONE",
            code: "# VAD fires\nawait other_speaking.wait()\n# Safe to respond",
          },
        ].map((item, i) => (
          <div key={i} className={`glass-card p-3 border-t-4 border-lcd-teal animate-slide-up stagger-${i + 1}`}>
            <div className="flex items-center gap-2 mb-2">
              <span className="w-6 h-6 rounded-full bg-lcd-teal/20 flex items-center justify-center text-xs font-bold text-lcd-teal">
                {item.layer}
              </span>
              <h4 className="font-semibold text-sm">{item.title}</h4>
            </div>
            <p className="text-xs text-muted-foreground mb-2">{item.desc}</p>
            <div className="font-mono text-[9px] bg-black/40 p-2 rounded whitespace-pre">
              {item.code}
            </div>
          </div>
        ))}
      </div>

      <div className="glass-bezel p-3 animate-scale-in stagger-4 relative z-10">
        <MermaidDiagram chart={turnTakingStateDiagram} className="max-h-[30vh]" />
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 7: STT Correction System
    // ─────────────────────────────────────────────────────────────────────────
    <div key="stt" className="h-full p-4 md:p-6 overflow-auto relative">
      <h2 className="hw-section-title mb-3 animate-slide-up relative z-10">Few-Shot STT Correction + Provider Chain</h2>

      <div className="glass-bezel p-3 mb-3 animate-scale-in stagger-1 relative z-10">
        <MermaidDiagram chart={sttCorrectionDiagram} className="max-h-[35vh]" />
      </div>

      <div className="grid md:grid-cols-2 gap-3 relative z-10">
        <div className="glass-card p-3 border-l-4 border-destructive animate-slide-in-left stagger-2">
          <h3 className="font-semibold text-sm mb-2 text-destructive">Old: Instruction-Only (60%)</h3>
          <div className="font-mono text-[9px] bg-black/40 p-2 rounded">
            System: &quot;Sen bir STT düzeltme asistanısın...&quot;<br/>
            User: &quot;merbaba bir pisa&quot;<br/>
            <span className="text-destructive">Output: &quot;Düzeltilmiş: merhaba...&quot; ❌</span>
          </div>
          <ul className="text-[10px] text-muted-foreground mt-2 space-y-1">
            <li>❌ Models add unwanted prefixes</li>
            <li>❌ Small models don&apos;t follow instructions</li>
          </ul>
        </div>

        <div className="glass-card p-3 border-l-4 border-led-active animate-slide-in-left stagger-3">
          <h3 className="font-semibold text-sm mb-2 text-led-active">New: Few-Shot (95%)</h3>
          <div className="font-mono text-[9px] bg-black/40 p-2 rounded">
            User: &quot;Merbaba bodrimda&quot;<br/>
            <span className="text-led-active">Asst: &quot;Merhaba Bodrum&apos;da&quot;</span><br/>
            User: &quot;{'{actual_input}'}&quot;<br/>
            <span className="text-led-active">Asst: Clean output! ✅</span>
          </div>
          <ul className="text-[10px] text-muted-foreground mt-2 space-y-1">
            <li>✅ Examples show exact format</li>
            <li>✅ Works with smaller, faster models</li>
          </ul>
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 8: TTS Warmup & Keepalive
    // ─────────────────────────────────────────────────────────────────────────
    <div key="warmup" className="h-full p-4 md:p-6 overflow-auto relative">
      <h2 className="hw-section-title mb-3 animate-slide-up relative z-10">TTS Pre-Warming + Keepalive Thread</h2>

      <div className="glass-bezel p-3 mb-3 animate-scale-in stagger-1 relative z-10">
        <MermaidDiagram chart={warmupDiagram} className="max-h-[35vh]" />
      </div>

      <div className="grid md:grid-cols-2 gap-3 relative z-10">
        <div className="glass-card p-3 border-l-4 border-destructive animate-slide-in-left stagger-2">
          <h3 className="font-semibold text-sm mb-2 text-destructive">Without Warmup</h3>
          <div className="font-mono text-[9px] bg-black/40 p-2 rounded space-y-1">
            <div>800ms → TTS request sent</div>
            <div className="text-destructive">6800ms → First audio! (6s cold start)</div>
            <div className="text-destructive font-bold mt-2">🎯 TOTAL: 6800ms ❌</div>
          </div>
        </div>

        <div className="glass-card p-3 border-l-4 border-led-active animate-slide-in-left stagger-3">
          <h3 className="font-semibold text-sm mb-2 text-led-active">With Keepalive</h3>
          <div className="font-mono text-[9px] bg-black/40 p-2 rounded space-y-1">
            <div>800ms → TTS request (GPU warm)</div>
            <div className="text-led-active">1000ms → First audio! (200ms)</div>
            <div className="text-led-active font-bold mt-2">🎯 TOTAL: 1000ms ✅</div>
          </div>
        </div>
      </div>

      <div className="mt-3 text-center animate-bounce-in stagger-4 relative z-10">
        <div className="inline-block lcd-panel px-6 py-3">
          <span className="text-2xl font-bold text-lcd-ink">6.8× faster</span>
          <span className="ml-2 text-sm text-lcd-ink/70">first response</span>
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 9: Performance Results
    // ─────────────────────────────────────────────────────────────────────────
    <div key="results" className="h-full p-6 md:p-8 overflow-auto relative">
      <div className="absolute inset-0 bg-gradient-to-br from-led-active/5 via-transparent to-lcd-teal/5 animate-gradient pointer-events-none" />

      <h2 className="hw-section-title mb-4 animate-slide-up relative z-10">Performance Achievements</h2>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6 relative z-10">
        {[
          { value: "<1s", label: "Response Time", sub: "user-perceived", before: "6.5s" },
          { value: "<2%", label: "Turn Overlap", sub: "vs 15-20% typical", before: "15-20%" },
          { value: "95%", label: "STT Accuracy", sub: "with correction", before: "60%" },
          { value: "6.8×", label: "Speed Boost", sub: "TTS warmup", before: "" },
        ].map((m, i) => (
          <div key={m.label} className={`glass-card p-4 text-center hover-lift hover-glow animate-bounce-in stagger-${i + 1}`}>
            <div className="text-3xl md:text-4xl font-bold text-led-active">{m.value}</div>
            <div className="text-xs font-medium mt-1">{m.label}</div>
            <div className="text-[10px] text-muted-foreground">{m.sub}</div>
            {m.before && (
              <div className="mt-2 text-[9px] text-destructive line-through">was: {m.before}</div>
            )}
          </div>
        ))}
      </div>

      <div className="glass-bezel p-4 animate-scale-in stagger-5 relative z-10">
        <h3 className="hw-section-title text-xs mb-3">Key Improvements Summary</h3>
        <div className="grid md:grid-cols-3 gap-4 text-sm">
          {[
            { metric: "8×", desc: "reduction in turn overlaps" },
            { metric: "6.5×", desc: "faster first response" },
            { metric: "35%", desc: "better STT correction" },
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-3">
              <span className="text-2xl font-bold text-lcd-teal">{item.metric}</span>
              <span className="text-muted-foreground">{item.desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 10: Market & Customers
    // ─────────────────────────────────────────────────────────────────────────
    <div key="market" className="h-full p-6 md:p-8 overflow-auto relative">
      <h2 className="hw-section-title mb-4 animate-slide-up relative z-10">Market Opportunity</h2>

      <div className="grid md:grid-cols-2 gap-4 mb-4 relative z-10">
        <div className="glass-card p-4 animate-slide-in-left stagger-1">
          <h3 className="font-semibold text-base mb-3 flex items-center gap-2">
            <span className="text-xl">🏢</span>
            Enterprise Call Centers
          </h3>
          <ul className="space-y-2 text-sm">
            {[
              { bold: "Banks & Telcos:", text: "IVR systems handling millions of calls" },
              { bold: "Airlines & Hotels:", text: "Booking systems with complex flows" },
              { bold: "E-commerce:", text: "Customer service automation" },
            ].map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="led led-active mt-1.5 shrink-0" />
                <span><strong>{item.bold}</strong> {item.text}</span>
              </li>
            ))}
          </ul>
          <div className="lcd-strip mt-3 text-xs">
            <span>Pain: Manual QA costs $15K+/month per tester</span>
          </div>
        </div>

        <div className="glass-card p-4 animate-slide-in-left stagger-2">
          <h3 className="font-semibold text-base mb-3 flex items-center gap-2">
            <span className="text-xl">🛠️</span>
            Voice AI Platform Vendors
          </h3>
          <ul className="space-y-2 text-sm">
            {[
              { bold: "Conversational AI:", text: "Pre-deploy validation at scale" },
              { bold: "Voice Cloning:", text: "Quality assurance for generated voices" },
              { bold: "CI/CD Integration:", text: "Automated regression testing" },
            ].map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="led led-active mt-1.5 shrink-0" />
                <span><strong>{item.bold}</strong> {item.text}</span>
              </li>
            ))}
          </ul>
          <div className="lcd-strip mt-3 text-xs">
            <span>Pain: Can&apos;t detect latency regressions before prod</span>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4 relative z-10">
        <div className="glass-bezel p-4 animate-scale-in stagger-3">
          <h3 className="hw-section-title text-xs mb-3">Market Size</h3>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { value: "$4.5B", label: "Conv. AI (2024)" },
              { value: "22%", label: "CAGR → 2030" },
              { value: "$500M", label: "Testing TAM" },
            ].map((item, i) => (
              <div key={i}>
                <div className="text-xl font-bold text-lcd-teal">{item.value}</div>
                <div className="text-[10px] text-muted-foreground">{item.label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-bezel p-4 animate-scale-in stagger-4">
          <h3 className="hw-section-title text-xs mb-3">Business Model</h3>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { tier: "Starter", price: "$99", sessions: "100" },
              { tier: "Pro", price: "$499", sessions: "1K + API" },
              { tier: "Enterprise", price: "Custom", sessions: "Unlimited" },
            ].map((item, i) => (
              <div key={i} className={`lcd-strip flex-col py-2 ${i === 1 ? "border border-lcd-teal/40" : ""}`}>
                <div className="text-xs font-bold">{item.tier}</div>
                <div className="text-lg font-bold text-lcd-teal">{item.price}</div>
                <div className="text-[10px]">{item.sessions}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 11: Why Voila Wins
    // ─────────────────────────────────────────────────────────────────────────
    <div key="why" className="h-full p-6 md:p-8 overflow-auto relative">
      <div className="absolute inset-0 bg-gradient-to-br from-lcd-teal/5 via-transparent to-led-active/5 animate-gradient pointer-events-none" />

      <h2 className="hw-section-title mb-4 animate-slide-up relative z-10">Why Voila Wins</h2>

      <div className="grid md:grid-cols-2 gap-4 relative z-10">
        {[
          {
            title: "Technical Excellence",
            weight: "35%",
            items: [
              "Sub-second response with streaming pipeline",
              "Hybrid turn-taking eliminates overlap (<2%)",
              "Efficient Freya + fal.ai API with keepalive",
              "Per-turn telemetry (VAD/STT/LLM/TTS breakdown)",
            ],
          },
          {
            title: "Innovation",
            weight: "25%",
            items: [
              "Double-agent architecture (unique approach)",
              "Few-shot STT correction with fallback chain",
              "LLM-as-Judge for objective evaluation",
              "Solves real problem: voice AI testing gap",
            ],
          },
          {
            title: "User Experience",
            weight: "20%",
            items: [
              "Natural conversation flow (<2% overlap)",
              "Turkish-native voices (ali/zeynep)",
              "95% STT accuracy post-correction",
              "Graceful error recovery",
            ],
          },
          {
            title: "Commercialization",
            weight: "20%",
            items: [
              "Clear customer segments defined",
              "SaaS pricing model ready",
              "$500M+ TAM in voice AI testing",
              "Horizontal scalability (parallel tests)",
            ],
          },
        ].map((card, cardIdx) => (
          <div key={card.title} className={`glass-card p-4 hover-lift animate-slide-up stagger-${cardIdx + 1}`}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-base text-lcd-teal">{card.title}</h3>
              <span className="lcd-badge text-[10px]">{card.weight}</span>
            </div>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {card.items.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-led-active">✓</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 12: Team (no titles)
    // ─────────────────────────────────────────────────────────────────────────
    <div key="team" className="h-full p-6 md:p-8 flex flex-col items-center justify-center relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-tr from-lcd-teal/5 via-transparent to-purple-500/5 animate-gradient" />

      <div className="grid grid-cols-3 gap-8 md:gap-12 max-w-2xl w-full relative z-10">
        {[
          { name: "Rana Pay Çenesiz", emoji: "🎨", delay: 1 },
          { name: "Oğuzhan Şimşek", emoji: "🧠", delay: 2 },
          { name: "Emre Arslan", emoji: "⚡", delay: 3 },
        ].map((member) => (
          <div
            key={member.name}
            className={`text-center animate-bounce-in stagger-${member.delay}`}
          >
            <div
              className="w-20 h-20 md:w-24 md:h-24 rounded-full bg-gradient-to-br from-lcd-teal/30 to-purple-500/30 mx-auto mb-4 flex items-center justify-center animate-float hover-glow"
              style={{ animationDelay: `${member.delay * 0.3}s` }}
            >
              <span className="text-3xl md:text-4xl">{member.emoji}</span>
            </div>
            <h3 className="font-semibold text-foreground text-sm md:text-base">{member.name}</h3>
          </div>
        ))}
      </div>

      <div className="mt-12 flex items-center justify-center gap-8 text-center animate-slide-up stagger-4 relative z-10">
        <div className="flex flex-col items-center">
          <div className="text-2xl">🇹🇷</div>
          <div className="text-xs text-muted-foreground mt-1">Turkey</div>
        </div>
        <div className="h-8 w-px bg-white/10" />
        <div className="flex flex-col items-center">
          <div className="text-2xl">🚀</div>
          <div className="text-xs text-muted-foreground mt-1">Ready to Scale</div>
        </div>
        <div className="h-8 w-px bg-white/10" />
        <div className="flex flex-col items-center">
          <div className="text-2xl">💡</div>
          <div className="text-xs text-muted-foreground mt-1">Voice AI Experts</div>
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 13: CTA
    // ─────────────────────────────────────────────────────────────────────────
    <div key="cta" className="h-full flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-lcd-teal/10 via-transparent to-purple-500/10 animate-gradient" />
      {[...Array(8)].map((_, i) => (
        <div
          key={i}
          className="absolute w-3 h-3 rounded-full bg-lcd-teal/20 animate-float"
          style={{
            left: `${10 + i * 12}%`,
            top: `${15 + (i % 4) * 20}%`,
            animationDelay: `${i * 0.4}s`,
            animationDuration: `${4 + i * 0.3}s`,
          }}
        />
      ))}

      <div className="glass-bezel p-6 md:p-8 mb-6 animate-bounce-in animate-pulse-glow relative z-10">
        <div className="lcd-panel px-8 md:px-16 py-6 md:py-10">
          <h1 className="text-4xl md:text-6xl font-black tracking-tight text-lcd-ink">
            VOILA
          </h1>
          <div className="mt-2 text-sm font-mono text-lcd-ink/80">
            AI AGENT TESTING PLATFORM
          </div>
        </div>
      </div>

      <h2 className="text-xl md:text-2xl font-semibold text-foreground mb-3 text-center animate-slide-up stagger-2 relative z-10">
        Test Your Voice AI Before Your Customers Do
      </h2>

      <div className="flex gap-6 mb-6 relative z-10">
        {[
          { value: "<1s", label: "Response" },
          { value: "<2%", label: "Overlap" },
          { value: "95%", label: "Accuracy" },
        ].map((s, i) => (
          <div key={s.label} className={`text-center animate-bounce-in stagger-${i + 3}`}>
            <div className="text-xl md:text-2xl font-bold text-led-active">{s.value}</div>
            <div className="text-[10px] text-muted-foreground">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="mb-6 animate-scale-in stagger-5 relative z-10">
        <a
          href="https://voila-nextjs.fly.dev"
          target="_blank"
          rel="noopener noreferrer"
          className="hw-btn text-sm md:text-base px-6 py-3 hover-lift animate-pulse-glow inline-flex items-center gap-2"
        >
          <span className="led led-active led-pulse" />
          Try Voila Today
        </a>
      </div>

      <div className="flex flex-wrap justify-center gap-2 relative z-10">
        {["Freya AI", "fal.ai", "LiveKit"].map((s, i) => (
          <span key={s} className={`lcd-badge text-[10px] animate-slide-up stagger-${i + 4}`}>
            <span className="led led-teal" />
            {s}
          </span>
        ))}
      </div>

      <div className="mt-4 text-xs text-muted-foreground animate-slide-up stagger-6 relative z-10">
        Voice AI Hackathon 2025 • Komünite Space, Vadistanbul
      </div>
    </div>,
  ];

  return (
    <div
      className="h-screen w-screen overflow-hidden bg-background"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <style dangerouslySetInnerHTML={{ __html: animationStyles }} />

      {/* Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-surface-1 z-50">
        <div
          className="h-full bg-lcd-teal transition-all duration-300 ease-out"
          style={{ width: `${((currentSlide + 1) / slides.length) * 100}%` }}
        />
      </div>

      {/* Slide Counter */}
      <div className="fixed top-3 right-3 z-50">
        <div className="lcd-badge text-xs">
          {currentSlide + 1} / {slides.length}
        </div>
      </div>

      {/* Navigation Dots */}
      <nav className="fixed right-3 top-1/2 -translate-y-1/2 z-50 hidden md:flex flex-col gap-1.5">
        {slides.map((_, i) => (
          <button
            key={i}
            onClick={() => goToSlide(i)}
            className={`w-2 h-2 rounded-full transition-all ${
              i === currentSlide
                ? "bg-lcd-teal scale-125"
                : "bg-white/20 hover:bg-white/40"
            }`}
          />
        ))}
      </nav>

      {/* Slide Content */}
      <div className="h-full w-full relative">
        {slides.map((slide, i) => (
          <div
            key={i}
            className={`absolute inset-0 transition-all duration-300 ease-out ${
              i === currentSlide
                ? "opacity-100 translate-y-0"
                : i < currentSlide
                ? "opacity-0 -translate-y-8 pointer-events-none"
                : "opacity-0 translate-y-8 pointer-events-none"
            }`}
          >
            {slide}
          </div>
        ))}
      </div>

      {/* Navigation Arrows */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex gap-3">
        <button
          onClick={prevSlide}
          disabled={currentSlide === 0}
          className="hw-btn px-4 py-2 text-sm disabled:opacity-30 disabled:cursor-not-allowed"
        >
          ←
        </button>
        <button
          onClick={nextSlide}
          disabled={currentSlide === slides.length - 1}
          className="hw-btn px-4 py-2 text-sm disabled:opacity-30 disabled:cursor-not-allowed"
        >
          →
        </button>
      </div>

      {/* Keyboard Hint */}
      <div className="fixed bottom-3 left-3 z-50 text-[10px] text-muted-foreground hidden md:block">
        ← → arrows • Space to advance
      </div>
    </div>
  );
}

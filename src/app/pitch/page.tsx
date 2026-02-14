"use client";

import { useState, useEffect, useRef, useCallback } from "react";

// ═══════════════════════════════════════════════════════════════════════════
// VOILA HACKATHON PITCH DECK v2
// Voice AI Testing Platform - Powered by Freya AI & fal.ai
// Comprehensive architecture diagrams and technical depth
// ═══════════════════════════════════════════════════════════════════════════

// CSS-in-JS animations
const animationStyles = `
  @keyframes float {
    0%, 100% { transform: translateY(0px); }
    50% { transform: translateY(-10px); }
  }
  @keyframes pulse-glow {
    0%, 100% { box-shadow: 0 0 20px rgba(0, 255, 204, 0.3); }
    50% { box-shadow: 0 0 40px rgba(0, 255, 204, 0.6); }
  }
  @keyframes shimmer {
    0% { background-position: -200% 0; }
    100% { background-position: 200% 0; }
  }
  @keyframes slide-up {
    0% { opacity: 0; transform: translateY(30px); }
    100% { opacity: 1; transform: translateY(0); }
  }
  @keyframes slide-in-left {
    0% { opacity: 0; transform: translateX(-30px); }
    100% { opacity: 1; transform: translateX(0); }
  }
  @keyframes slide-in-right {
    0% { opacity: 0; transform: translateX(30px); }
    100% { opacity: 1; transform: translateX(0); }
  }
  @keyframes scale-in {
    0% { opacity: 0; transform: scale(0.9); }
    100% { opacity: 1; transform: scale(1); }
  }
  @keyframes typing {
    0% { width: 0; }
    100% { width: 100%; }
  }
  @keyframes blink {
    0%, 100% { opacity: 1; }
    50% { opacity: 0; }
  }
  @keyframes rotate-slow {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
  @keyframes gradient-shift {
    0% { background-position: 0% 50%; }
    50% { background-position: 100% 50%; }
    100% { background-position: 0% 50%; }
  }
  @keyframes bounce-in {
    0% { opacity: 0; transform: scale(0.3); }
    50% { transform: scale(1.05); }
    70% { transform: scale(0.9); }
    100% { opacity: 1; transform: scale(1); }
  }
  @keyframes wiggle {
    0%, 100% { transform: rotate(-3deg); }
    50% { transform: rotate(3deg); }
  }
  @keyframes count-up {
    0% { opacity: 0; transform: translateY(20px); }
    100% { opacity: 1; transform: translateY(0); }
  }
  .animate-float { animation: float 3s ease-in-out infinite; }
  .animate-pulse-glow { animation: pulse-glow 2s ease-in-out infinite; }
  .animate-shimmer {
    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent);
    background-size: 200% 100%;
    animation: shimmer 2s infinite;
  }
  .animate-slide-up { animation: slide-up 0.6s ease-out forwards; }
  .animate-slide-in-left { animation: slide-in-left 0.6s ease-out forwards; }
  .animate-slide-in-right { animation: slide-in-right 0.6s ease-out forwards; }
  .animate-scale-in { animation: scale-in 0.5s ease-out forwards; }
  .animate-bounce-in { animation: bounce-in 0.6s ease-out forwards; }
  .animate-wiggle { animation: wiggle 0.3s ease-in-out; }
  .animate-gradient {
    background-size: 200% 200%;
    animation: gradient-shift 3s ease infinite;
  }
  .animate-rotate-slow { animation: rotate-slow 20s linear infinite; }
  .stagger-1 { animation-delay: 0.1s; opacity: 0; }
  .stagger-2 { animation-delay: 0.2s; opacity: 0; }
  .stagger-3 { animation-delay: 0.3s; opacity: 0; }
  .stagger-4 { animation-delay: 0.4s; opacity: 0; }
  .stagger-5 { animation-delay: 0.5s; opacity: 0; }
  .stagger-6 { animation-delay: 0.6s; opacity: 0; }
  .hover-lift { transition: transform 0.3s ease, box-shadow 0.3s ease; }
  .hover-lift:hover { transform: translateY(-5px); box-shadow: 0 10px 30px rgba(0,0,0,0.3); }
  .hover-glow:hover { box-shadow: 0 0 30px rgba(0, 255, 204, 0.4); }
  .particle {
    position: absolute;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: rgba(0, 255, 204, 0.5);
    pointer-events: none;
  }
`;

export default function PitchPage() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [slideKey, setSlideKey] = useState(0); // For re-triggering animations

  const goToSlide = useCallback((index: number) => {
    if (index >= 0 && index < 13 && !isAnimating) {
      setIsAnimating(true);
      setCurrentSlide(index);
      setSlideKey(prev => prev + 1); // Re-trigger animations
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
  // SLIDES
  // ═══════════════════════════════════════════════════════════════════════════

  const slides = [
    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 1: Title
    // ─────────────────────────────────────────────────────────────────────────
    <div key="title" className="flex flex-col items-center justify-center h-full text-center px-6 relative overflow-hidden">
      {/* Animated background gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-lcd-teal/5 via-transparent to-purple-500/5 animate-gradient" />

      {/* Floating particles effect */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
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
      </div>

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
        Automated Turkish-language voice conversations between AI agents
        with sub-second latency and comprehensive telemetry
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
    // SLIDE 2: Problem - Visual
    // ─────────────────────────────────────────────────────────────────────────
    <div key="problem" className="h-full p-6 md:p-8 overflow-auto">
      <h2 className="hw-section-title mb-4">The Voice AI Testing Problem</h2>

      {/* Visual Problem Diagram */}
      <div className="glass-bezel p-4 mb-4">
        <div className="font-mono text-[10px] md:text-xs leading-relaxed">
          <div className="text-muted-foreground mb-2">WITHOUT PROPER TURN COORDINATION:</div>
          <div className="bg-black/40 p-3 rounded space-y-2">
            <div className="flex items-start gap-2">
              <span className="text-lcd-teal shrink-0">AGENT:</span>
              <span>"Merhaba!"</span>
              <span className="text-destructive">[300ms]</span>
              <span>"Size nasıl"</span>
              <span className="text-destructive">[400ms]</span>
              <span>"yardımcı olabilirim?"</span>
            </div>
            <div className="flex items-center gap-2 text-destructive">
              <span className="shrink-0">↑ VAD TRIGGERS</span>
              <span className="h-px flex-1 bg-destructive/50" />
              <span>0.5s silence threshold</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-led-active shrink-0">CALLER:</span>
              <span className="text-destructive">INTERRUPTS! "Bir pizza—" ❌</span>
            </div>
          </div>
          <div className="mt-3 text-muted-foreground">
            Issue: VAD can't distinguish sentence gaps from turn endings
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-3 mb-4">
        <div className="glass-card p-3 border-l-4 border-destructive">
          <div className="text-2xl font-bold text-destructive">15-20%</div>
          <div className="text-xs text-muted-foreground">Turn overlap rate (industry avg)</div>
        </div>
        <div className="glass-card p-3 border-l-4 border-destructive">
          <div className="text-2xl font-bold text-destructive">~60%</div>
          <div className="text-xs text-muted-foreground">Turkish STT accuracy (raw)</div>
        </div>
        <div className="glass-card p-3 border-l-4 border-destructive">
          <div className="text-2xl font-bold text-destructive">6+ sec</div>
          <div className="text-xs text-muted-foreground">TTS cold start latency</div>
        </div>
      </div>

      <div className="glass-card">
        <h3 className="hw-section-title text-xs mb-3">Why Testing Voice AI is Hard</h3>
        <div className="grid md:grid-cols-2 gap-3 text-xs">
          <div className="flex items-start gap-2">
            <span className="led led-red mt-1 shrink-0" />
            <div>
              <span className="font-semibold text-foreground">Manual testing doesn't scale</span>
              <p className="text-muted-foreground">QA teams can't test thousands of scenarios</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="led led-red mt-1 shrink-0" />
            <div>
              <span className="font-semibold text-foreground">Latency invisible to users</span>
              <p className="text-muted-foreground">No visibility into VAD/STT/LLM/TTS breakdown</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="led led-red mt-1 shrink-0" />
            <div>
              <span className="font-semibold text-foreground">Turkish language challenges</span>
              <p className="text-muted-foreground">Agglutinative morphology, limited TTS options</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="led led-red mt-1 shrink-0" />
            <div>
              <span className="font-semibold text-foreground">Inconsistent evaluation</span>
              <p className="text-muted-foreground">No objective scoring for conversation quality</p>
            </div>
          </div>
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 3: Solution - High Level Architecture
    // ─────────────────────────────────────────────────────────────────────────
    <div key="solution" className="h-full p-6 md:p-8 overflow-auto relative">
      <div className="absolute inset-0 bg-gradient-to-bl from-lcd-teal/5 via-transparent to-purple-500/5 animate-gradient pointer-events-none" />

      <h2 className="hw-section-title mb-4 animate-slide-up relative z-10">Voila: Double-Agent Voice Testing</h2>

      {/* System Architecture Diagram */}
      <div className="glass-bezel p-4 mb-4 animate-scale-in stagger-1 relative z-10">
        <div className="font-mono text-[9px] md:text-[11px] leading-relaxed">
          <pre className="overflow-x-auto whitespace-pre">
{`┌─────────────────────────────────────────────────────────────────┐
│                     NEXT.JS ORCHESTRATOR                         │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │  Session Manager: Creates rooms, spawns agents, monitors   │  │
│  │  API Routes: /config, /scenario, /transcript, /telemetry   │  │
│  └────────────────────────────────────────────────────────────┘  │
└───────────────────┬─────────────────────────┬────────────────────┘
                    │                         │
                    ▼                         ▼
     ┌──────────────────────┐     ┌──────────────────────┐
     │   SUPPORT AGENT      │     │   CALLER AGENT       │
     │   (Agent Under Test) │     │   (Test Simulator)   │
     │                      │     │                      │
     │  • Freya STT Turkish │     │  • Freya STT Turkish │
     │  • fal.ai gpt-4o-mini│     │  • fal.ai gpt-4o-mini│
     │  • Freya TTS (ali)   │     │  • Freya TTS (zeynep)│
     │  • Silero VAD        │     │  • Silero VAD        │
     └──────────┬───────────┘     └──────────┬───────────┘
                │                             │
                │    ┌───────────────────┐    │
                └────►   LIVEKIT ROOM    ◄────┘
                     │                   │
                     │  48kHz PCM Audio  │
                     │  20ms frames      │
                     │  Data Channel:    │
                     │   Turn signals    │
                     │   UUID dedup      │
                     │  Egress → R2/S3   │
                     └───────────────────┘`}
          </pre>
        </div>
      </div>

      {/* Key Innovation Cards */}
      <div className="grid md:grid-cols-3 gap-3 relative z-10">
        {[
          { icon: "🎯", title: "Scenario-Driven", desc: "Goal-oriented conversations with personas. Automatic completion detection." },
          { icon: "📊", title: "Per-Turn Telemetry", desc: "VAD, STT, LLM TTFT, TTS timing breakdown. Overlap detection." },
          { icon: "⚖️", title: "LLM-as-Judge", desc: "Automated scoring: accuracy, completeness, efficiency, tone." },
        ].map((card, i) => (
          <div key={card.title} className={`glass-card p-3 hover-lift hover-glow animate-slide-up stagger-${i + 2}`}>
            <div className="lcd-panel text-center py-2 mb-2 animate-float" style={{ animationDelay: `${i * 0.3}s` }}>
              <span className="text-xl">{card.icon}</span>
            </div>
            <h3 className="font-semibold text-sm mb-1">{card.title}</h3>
            <p className="text-xs text-muted-foreground">{card.desc}</p>
          </div>
        ))}
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 4: Voice Pipeline - Detailed Timeline
    // ─────────────────────────────────────────────────────────────────────────
    <div key="pipeline" className="h-full p-6 md:p-8 overflow-auto">
      <h2 className="hw-section-title mb-4">Voice Processing Pipeline</h2>

      {/* Timeline Diagram */}
      <div className="glass-bezel p-4 mb-4">
        <div className="font-mono text-[9px] md:text-[11px] leading-relaxed">
          <div className="text-muted-foreground mb-2">RESPONSE TIMELINE (milliseconds from VAD end):</div>
          <pre className="overflow-x-auto whitespace-pre bg-black/40 p-3 rounded">
{`  0ms    ┃ VAD: END_OF_SPEECH detected (0.5s silence)
         ┃
  0ms    ┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
         ┃  STT: Send 48kHz audio to Freya whisper-trt  ┃
 300ms   ┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
         ┃  Raw: "merbaba bir pisa siperişi"
         ┃
 300ms   ┣━━━━━━━━━━━━━━━━━━━━━━┓
         ┃  STT Correction       ┃  Gemini → GPT-4o → Groq
 400ms   ┣━━━━━━━━━━━━━━━━━━━━━━┛
         ┃  Fixed: "merhaba bir pizza siparişi"
         ┃
 400ms   ┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
         ┃  LLM: fal.ai gpt-4o-mini streaming         ┃
 600ms   ┃  ┗━ First Token (200ms TTFT)               ┃
         ┃     Buffer until sentence boundary         ┃
 800ms   ┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
         ┃  First sentence: "Elbette!"
         ┃
 800ms   ┣━━━━━━━━━━━━━━━━━━━━━┓
         ┃  TTS: Freya streaming ┃  (GPU pre-warmed!)
1000ms   ┣━━━━━━━━━━━━━━━━━━━━━┛
         ┃  ▶ First audio chunk to LiveKit
         ┃
   🎯    ┃  TOTAL: ~1000ms user-perceived latency`}
          </pre>
        </div>
      </div>

      {/* Tech Stack Detail */}
      <div className="grid md:grid-cols-4 gap-2">
        {[
          { icon: "🎤", label: "Freya STT", desc: "whisper-trt Turkish", time: "~300ms", sponsor: true },
          { icon: "✨", label: "STT Correction", desc: "Few-shot + fallback", time: "~100ms", sponsor: false },
          { icon: "🧠", label: "fal.ai LLM", desc: "gpt-4o-mini stream", time: "~200ms TTFT", sponsor: true },
          { icon: "🔊", label: "Freya TTS", desc: "PCM streaming", time: "~200ms", sponsor: true },
        ].map((s) => (
          <div key={s.label} className={`glass-card p-2 ${s.sponsor ? "border border-lcd-teal/30" : ""}`}>
            <div className="flex items-center gap-2 mb-1">
              <span>{s.icon}</span>
              <span className={`text-xs font-semibold ${s.sponsor ? "text-lcd-teal" : ""}`}>{s.label}</span>
            </div>
            <div className="text-[10px] text-muted-foreground">{s.desc}</div>
            <div className="lcd-badge mt-1 text-[9px]">{s.time}</div>
          </div>
        ))}
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 5: Turn-Taking System - State Machine
    // ─────────────────────────────────────────────────────────────────────────
    <div key="turn-taking" className="h-full p-6 md:p-8 overflow-auto">
      <h2 className="hw-section-title mb-4">Hybrid Turn-Taking: 3-Layer Defense</h2>

      {/* State Machine Diagram */}
      <div className="glass-bezel p-4 mb-4">
        <div className="font-mono text-[9px] md:text-[10px] leading-relaxed">
          <pre className="overflow-x-auto whitespace-pre bg-black/40 p-3 rounded">
{`CALLER AGENT                           SUPPORT AGENT
════════════                           ══════════════

[IDLE] ──┐                           ┌── [IDLE]
         │ other_speaking=SET        │
         │ listening_enabled=SET     │
         │                           │
         ▼                           ▼
    [CHECK TURN]                [CHECK TURN]
         │                           │
         │ VAD: END_OF_SPEECH        │
         ▼                           ▼
    [WAIT FOR                   [WAIT FOR
     RESPONDER_                  CALLER_
     TURN_DONE]                  TURN_DONE]
         │ timeout: 5s               │
         ▼                           ▼
    [PROCESSING]                [PROCESSING]
         │                           │
    STT → Correct               STT → Correct
    LLM → Stream                LLM → Stream
         │                           │
         ▼                           ▼
    [SPEAKING]                  [SPEAKING]
         │                           │
    listening_enabled.clear()   listening_enabled.clear()
    "CALLER_SPEAKING" ────────► other_speaking.clear()
         │                           │
    Stream TTS audio            Stream TTS audio
         │                           │
    "CALLER_TURN_DONE" ────────► other_speaking.set()
         │                           │
    sleep(0.3s)                 sleep(1.0s)
    listening_enabled.set()     listening_enabled.set()
         │                           │
         └──────────► [IDLE] ◄───────┘`}
          </pre>
        </div>
      </div>

      {/* Three Layers */}
      <div className="grid md:grid-cols-3 gap-3">
        <div className="glass-card p-3 border-t-4 border-lcd-teal">
          <div className="flex items-center gap-2 mb-2">
            <span className="w-6 h-6 rounded-full bg-lcd-teal/20 flex items-center justify-center text-xs font-bold text-lcd-teal">1</span>
            <h4 className="font-semibold text-sm">Turn Signaling</h4>
          </div>
          <p className="text-xs text-muted-foreground mb-2">
            Data channel messages with UUID deduplication
          </p>
          <div className="font-mono text-[9px] bg-black/40 p-2 rounded">
            CALLER_SPEAKING<br/>
            CALLER_TURN_DONE<br/>
            RESPONDER_READY:{"{uuid}"}
          </div>
        </div>

        <div className="glass-card p-3 border-t-4 border-lcd-teal">
          <div className="flex items-center gap-2 mb-2">
            <span className="w-6 h-6 rounded-full bg-lcd-teal/20 flex items-center justify-center text-xs font-bold text-lcd-teal">2</span>
            <h4 className="font-semibold text-sm">VAD Muting</h4>
          </div>
          <p className="text-xs text-muted-foreground mb-2">
            Don't process own audio echoing back
          </p>
          <div className="font-mono text-[9px] bg-black/40 p-2 rounded">
            listening_enabled.clear()<br/>
            # speak...<br/>
            listening_enabled.set()
          </div>
        </div>

        <div className="glass-card p-3 border-t-4 border-lcd-teal">
          <div className="flex items-center gap-2 mb-2">
            <span className="w-6 h-6 rounded-full bg-lcd-teal/20 flex items-center justify-center text-xs font-bold text-lcd-teal">3</span>
            <h4 className="font-semibold text-sm">Turn Waiting</h4>
          </div>
          <p className="text-xs text-muted-foreground mb-2">
            Wait for explicit TURN_DONE signal
          </p>
          <div className="font-mono text-[9px] bg-black/40 p-2 rounded">
            # VAD fires<br/>
            await other_speaking.wait()<br/>
            # Safe to respond
          </div>
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 6: STT Correction - Few-Shot + Provider Chain
    // ─────────────────────────────────────────────────────────────────────────
    <div key="stt" className="h-full p-6 md:p-8 overflow-auto">
      <h2 className="hw-section-title mb-4">Few-Shot STT Correction</h2>

      {/* Problem → Solution */}
      <div className="grid md:grid-cols-2 gap-4 mb-4">
        <div className="glass-card border-l-4 border-destructive p-3">
          <h3 className="font-semibold text-sm mb-2 text-destructive">Old Approach (60% accuracy)</h3>
          <div className="font-mono text-[9px] bg-black/40 p-2 rounded mb-2">
            System: "Sen bir STT düzeltme asistanısın..."<br/>
            User: "merbaba bir pisa siperişi"<br/>
            <span className="text-destructive">Output: "Düzeltilmiş: merhaba..."</span>
          </div>
          <ul className="text-xs text-muted-foreground space-y-1">
            <li>❌ Models add unwanted prefixes</li>
            <li>❌ Small models don't follow instructions</li>
            <li>❌ Single point of failure</li>
          </ul>
        </div>

        <div className="glass-card border-l-4 border-led-active p-3">
          <h3 className="font-semibold text-sm mb-2 text-led-active">New Approach (95% accuracy)</h3>
          <div className="font-mono text-[9px] bg-black/40 p-2 rounded mb-2">
            User: "Merbaba bodrimda"<br/>
            <span className="text-led-active">Asst: "Merhaba Bodrum'da"</span><br/>
            User: "konardırmak istiyorsunuz"<br/>
            <span className="text-led-active">Asst: "konaklamak istiyorsunuz"</span><br/>
            User: {"{actual_input}"}
          </div>
          <ul className="text-xs text-muted-foreground space-y-1">
            <li>✅ Few-shot shows exact format</li>
            <li>✅ Works with smaller, faster models</li>
            <li>✅ Multi-provider fallback chain</li>
          </ul>
        </div>
      </div>

      {/* Provider Chain */}
      <div className="glass-bezel p-4">
        <h3 className="hw-section-title text-xs mb-3">Provider Chain (Fastest → Most Capable)</h3>
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          {[
            { name: "Gemini Flash", latency: "100-200ms", rate: "95%", primary: true },
            { name: "GPT-4o-mini", latency: "200-300ms", rate: "90%", primary: false },
            { name: "Groq Llama 70B", latency: "300-400ms", rate: "85%", primary: false },
          ].map((p, i, arr) => (
            <div key={p.name} className="flex items-center gap-2">
              <div className={`glass-card p-3 shrink-0 ${p.primary ? "border border-led-active/40" : ""}`}>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`led ${p.primary ? "led-active" : ""}`} />
                  <span className="font-semibold text-xs">{p.name}</span>
                </div>
                <div className="text-[10px] text-muted-foreground">{p.latency}</div>
                <div className="lcd-badge mt-1 text-[9px]">{p.rate} success</div>
              </div>
              {i < arr.length - 1 && <span className="text-muted-foreground shrink-0">→ fallback →</span>}
            </div>
          ))}
        </div>
        <div className="mt-3 font-mono text-[10px] bg-black/40 p-2 rounded">
          Input: "merbaba bir pisa siperişi" → Output: "merhaba bir pizza siparişi" ✅
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 7: TTS Warmup - Cold Start Elimination
    // ─────────────────────────────────────────────────────────────────────────
    <div key="warmup" className="h-full p-6 md:p-8 overflow-auto">
      <h2 className="hw-section-title mb-4">TTS Pre-Warming & Keepalive</h2>

      {/* Before/After Timeline */}
      <div className="grid md:grid-cols-2 gap-4 mb-4">
        <div className="glass-bezel p-3 border-l-4 border-destructive">
          <h3 className="font-semibold text-sm mb-2 text-destructive">Without Warmup (Cold GPU)</h3>
          <div className="font-mono text-[9px] bg-black/40 p-2 rounded">
            0ms    VAD end<br/>
            300ms  STT complete<br/>
            400ms  STT correction<br/>
            600ms  LLM first token<br/>
            800ms  First sentence → TTS<br/>
            <span className="text-destructive">6800ms First audio! (6s cold start)</span><br/>
            <br/>
            <span className="text-destructive">🎯 TOTAL: 6800ms ❌</span>
          </div>
        </div>

        <div className="glass-bezel p-3 border-l-4 border-led-active">
          <h3 className="font-semibold text-sm mb-2 text-led-active">With Pre-Warm + Keepalive</h3>
          <div className="font-mono text-[9px] bg-black/40 p-2 rounded">
            0ms    VAD end<br/>
            300ms  STT complete (warm)<br/>
            400ms  STT correction<br/>
            600ms  LLM first token<br/>
            800ms  First sentence → TTS<br/>
            <span className="text-led-active">1000ms First audio! (GPU warm)</span><br/>
            <br/>
            <span className="text-led-active">🎯 TOTAL: 1000ms ✅</span>
          </div>
        </div>
      </div>

      {/* How It Works */}
      <div className="glass-card p-4">
        <h3 className="hw-section-title text-xs mb-3">Keepalive System</h3>
        <div className="grid md:grid-cols-3 gap-3 text-xs">
          <div className="flex items-start gap-2">
            <span className="led led-active mt-1 shrink-0" />
            <div>
              <span className="font-semibold">Worker Startup</span>
              <p className="text-muted-foreground">Pre-warm STT + TTS before accepting jobs</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="led led-active mt-1 shrink-0" />
            <div>
              <span className="font-semibold">Background Thread</span>
              <p className="text-muted-foreground">Ping fal.ai every 3 min to prevent spin-down</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="led led-active mt-1 shrink-0" />
            <div>
              <span className="font-semibold">Per-Job Check</span>
              <p className="text-muted-foreground">Quick warm validation before each session</p>
            </div>
          </div>
        </div>
        <div className="mt-4 text-center">
          <div className="inline-block lcd-panel px-6 py-3">
            <span className="text-2xl font-bold text-lcd-ink">6.8× faster</span>
            <span className="ml-2 text-sm text-lcd-ink/70">first response</span>
          </div>
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 8: Performance Results
    // ─────────────────────────────────────────────────────────────────────────
    <div key="results" className="h-full p-6 md:p-8 overflow-auto relative">
      {/* Subtle animated background */}
      <div className="absolute inset-0 bg-gradient-to-br from-led-active/5 via-transparent to-lcd-teal/5 animate-gradient pointer-events-none" />

      <h2 className="hw-section-title mb-4 animate-slide-up relative z-10">Performance Achievements</h2>

      {/* Before/After Comparison */}
      <div className="glass-bezel p-4 mb-4 animate-scale-in stagger-1 relative z-10">
        <div className="font-mono text-[10px] leading-relaxed">
          <pre className="overflow-x-auto whitespace-pre bg-black/40 p-3 rounded">
{`╔═══════════════════════════════════════════════════════════════╗
║              SYSTEM PERFORMANCE COMPARISON                     ║
╠═══════════════════════════════════════════════════════════════╣
║                                                               ║
║  METRIC                    BEFORE          AFTER    IMPROVE   ║
║  ─────────────────────────────────────────────────────────    ║
║  Turn Overlap Rate         15-20%          <2%       8× ✅    ║
║  STT Correction            ~60%            ~95%     +35% ✅   ║
║  First Response            ~6500ms         ~1000ms  6.5× ✅   ║
║  Average Response          ~1500ms         ~1000ms  1.5× ✅   ║
║  Conversation Quality      Choppy          Natural        ✅   ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝`}
          </pre>
        </div>
      </div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 relative z-10">
        {[
          { value: "<1s", label: "Response Time", sub: "user-perceived" },
          { value: "<2%", label: "Turn Overlap", sub: "vs 15-20% typical" },
          { value: "95%", label: "STT Accuracy", sub: "with correction" },
          { value: "3min", label: "Keepalive", sub: "prevents cold start" },
        ].map((m, i) => (
          <div key={m.label} className={`glass-card p-3 text-center hover-lift hover-glow animate-bounce-in stagger-${i + 2}`}>
            <div className="text-2xl md:text-3xl font-bold text-led-active">{m.value}</div>
            <div className="text-xs font-medium mt-1">{m.label}</div>
            <div className="text-[10px] text-muted-foreground">{m.sub}</div>
          </div>
        ))}
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 9: Demo Screenshots
    // ─────────────────────────────────────────────────────────────────────────
    <div key="demo" className="h-full p-6 md:p-8 overflow-auto">
      <h2 className="hw-section-title mb-4">Platform Demo</h2>

      <div className="grid md:grid-cols-2 gap-4">
        {[
          { icon: "🎙️", title: "Live Voice Testing", desc: "Real-time conversation with turn indicators" },
          { icon: "📊", title: "Telemetry Dashboard", desc: "Per-turn VAD/STT/LLM/TTS breakdown" },
          { icon: "⚖️", title: "LLM-as-Judge", desc: "Automated accuracy, tone, completeness scoring" },
          { icon: "🎯", title: "Scenario Builder", desc: "Goal-driven personas with completion detection" },
        ].map((item) => (
          <div key={item.title} className="glass-card">
            <h3 className="font-semibold text-sm mb-2 flex items-center gap-2">
              <span className="led led-teal" />
              {item.title}
            </h3>
            <div className="aspect-video bg-black/40 rounded-lg flex items-center justify-center border border-white/10">
              <div className="text-center text-muted-foreground">
                <div className="text-3xl mb-2">{item.icon}</div>
                <div className="text-xs">{item.desc}</div>
                <div className="text-[10px] mt-1 opacity-50">[Screenshot placeholder]</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 10: Market & Customers
    // ─────────────────────────────────────────────────────────────────────────
    <div key="market" className="h-full p-6 md:p-8 overflow-auto">
      <h2 className="hw-section-title mb-4">Market Opportunity</h2>

      {/* Target Customers */}
      <div className="grid md:grid-cols-2 gap-4 mb-4">
        <div className="glass-card p-4">
          <h3 className="font-semibold text-base mb-3 flex items-center gap-2">
            <span className="lcd-panel px-2 py-1">🏢</span>
            Enterprise Call Centers
          </h3>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <span className="led led-active mt-1.5 shrink-0" />
              <span><strong>Banks & Telcos:</strong> IVR systems handling millions of calls</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="led led-active mt-1.5 shrink-0" />
              <span><strong>Airlines & Hotels:</strong> Booking systems with complex flows</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="led led-active mt-1.5 shrink-0" />
              <span><strong>E-commerce:</strong> Customer service automation</span>
            </li>
          </ul>
          <div className="lcd-strip mt-3 text-xs">
            <span>Pain:</span>
            <span>Manual QA costs $15K+/month per tester</span>
          </div>
        </div>

        <div className="glass-card p-4">
          <h3 className="font-semibold text-base mb-3 flex items-center gap-2">
            <span className="lcd-panel px-2 py-1">🛠️</span>
            Voice AI Platform Vendors
          </h3>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <span className="led led-active mt-1.5 shrink-0" />
              <span><strong>Conversational AI:</strong> Pre-deploy validation at scale</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="led led-active mt-1.5 shrink-0" />
              <span><strong>Voice Cloning:</strong> Quality assurance for generated voices</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="led led-active mt-1.5 shrink-0" />
              <span><strong>CI/CD Integration:</strong> Automated regression testing</span>
            </li>
          </ul>
          <div className="lcd-strip mt-3 text-xs">
            <span>Pain:</span>
            <span>Can't detect latency regressions before prod</span>
          </div>
        </div>
      </div>

      {/* Market Size & Business Model */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="glass-bezel p-4">
          <h3 className="hw-section-title text-xs mb-3">Market Size</h3>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="text-xl font-bold text-lcd-teal">$4.5B</div>
              <div className="text-[10px] text-muted-foreground">Conv. AI (2024)</div>
            </div>
            <div>
              <div className="text-xl font-bold text-lcd-teal">22%</div>
              <div className="text-[10px] text-muted-foreground">CAGR → 2030</div>
            </div>
            <div>
              <div className="text-xl font-bold text-lcd-teal">$500M</div>
              <div className="text-[10px] text-muted-foreground">Testing TAM</div>
            </div>
          </div>
        </div>

        <div className="glass-bezel p-4">
          <h3 className="hw-section-title text-xs mb-3">Business Model</h3>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="lcd-strip flex-col py-2">
              <div className="text-xs font-bold">Starter</div>
              <div className="text-lg font-bold text-lcd-teal">$99</div>
              <div className="text-[10px]">100 sessions</div>
            </div>
            <div className="lcd-strip flex-col py-2 border border-lcd-teal/40">
              <div className="text-xs font-bold">Pro</div>
              <div className="text-lg font-bold text-lcd-teal">$499</div>
              <div className="text-[10px]">1K + API</div>
            </div>
            <div className="lcd-strip flex-col py-2">
              <div className="text-xs font-bold">Enterprise</div>
              <div className="text-lg font-bold text-lcd-teal">Custom</div>
              <div className="text-[10px]">Unlimited</div>
            </div>
          </div>
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 11: Why Voila Wins
    // ─────────────────────────────────────────────────────────────────────────
    <div key="why" className="h-full p-6 md:p-8 overflow-auto relative">
      {/* Animated gradient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-lcd-teal/5 via-transparent to-led-active/5 animate-gradient pointer-events-none" />

      <h2 className="hw-section-title mb-4 animate-slide-up relative z-10">Why Voila Wins</h2>

      <div className="grid md:grid-cols-2 gap-4 mb-4 relative z-10">
        {[
          {
            title: "Technical Excellence (35%)",
            items: [
              "Sub-second response with streaming pipeline",
              "Hybrid turn-taking eliminates overlap",
              "Efficient Freya + fal.ai API usage with keepalive",
              "Per-turn telemetry for debugging",
            ],
          },
          {
            title: "Innovation (25%)",
            items: [
              "Double-agent architecture (unique approach)",
              "Few-shot STT correction with fallback chain",
              "LLM-as-Judge for objective evaluation",
              "Solves real problem: voice AI testing gap",
            ],
          },
          {
            title: "User Experience (20%)",
            items: [
              "Natural conversation flow (<2% overlap)",
              "Turkish-native voices (ali/zeynep)",
              "95% STT accuracy post-correction",
              "Graceful error recovery",
            ],
          },
          {
            title: "Commercialization (20%)",
            items: [
              "Clear customer segments (call centers, platforms)",
              "SaaS pricing model ready",
              "$500M+ TAM in voice AI testing",
              "Horizontal scalability (parallel tests)",
            ],
          },
        ].map((card, cardIdx) => (
          <div key={card.title} className={`glass-card p-4 hover-lift hover-glow animate-slide-up stagger-${cardIdx + 1}`}>
            <h3 className="font-semibold text-base mb-3 text-lcd-teal">{card.title}</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {card.items.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-led-active animate-bounce-in" style={{ animationDelay: `${(cardIdx * 4 + i) * 0.1}s` }}>✓</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 12: Team
    // ─────────────────────────────────────────────────────────────────────────
    <div key="team" className="h-full p-6 md:p-8 flex flex-col items-center justify-center relative overflow-hidden">
      {/* Animated background */}
      <div className="absolute inset-0 bg-gradient-to-tr from-lcd-teal/5 via-transparent to-purple-500/5 animate-gradient" />

      <h2 className="hw-section-title mb-8 animate-slide-up relative z-10">Team</h2>

      <div className="grid grid-cols-3 gap-4 md:gap-6 max-w-2xl w-full mb-6 relative z-10">
        {[
          { name: "Rana Pay Çenesiz", role: "Product & Design", emoji: "🎨", delay: 1 },
          { name: "Oğuzhan Şimşek", role: "Backend & AI", emoji: "🧠", delay: 2 },
          { name: "Emre Arslan", role: "Full-Stack & Infra", emoji: "⚡", delay: 3 },
        ].map((member) => (
          <div
            key={member.name}
            className={`glass-card text-center p-4 hover-lift hover-glow animate-bounce-in stagger-${member.delay}`}
          >
            <div className="w-14 h-14 md:w-16 md:h-16 rounded-full bg-gradient-to-br from-lcd-teal/30 to-purple-500/30 mx-auto mb-3 flex items-center justify-center animate-float" style={{ animationDelay: `${member.delay * 0.3}s` }}>
              <span className="text-xl md:text-2xl">{member.emoji}</span>
            </div>
            <h3 className="font-semibold text-foreground text-sm">{member.name}</h3>
            <p className="text-xs text-muted-foreground">{member.role}</p>
          </div>
        ))}
      </div>

      <div className="glass-bezel p-4 max-w-lg animate-slide-up stagger-4 relative z-10">
        <div className="flex items-center justify-center gap-6 text-center">
          <div className="flex flex-col items-center">
            <div className="text-2xl font-bold text-lcd-teal">🇹🇷</div>
            <div className="text-xs text-muted-foreground mt-1">Based in Turkey</div>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <div className="flex flex-col items-center">
            <div className="text-2xl font-bold text-lcd-teal">🚀</div>
            <div className="text-xs text-muted-foreground mt-1">Ready to Scale</div>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <div className="flex flex-col items-center">
            <div className="text-2xl font-bold text-lcd-teal">💡</div>
            <div className="text-xs text-muted-foreground mt-1">Voice AI Experts</div>
          </div>
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 13: CTA
    // ─────────────────────────────────────────────────────────────────────────
    <div key="cta" className="h-full flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Animated background with multiple gradients */}
      <div className="absolute inset-0 bg-gradient-to-br from-lcd-teal/10 via-transparent to-purple-500/10 animate-gradient" />
      <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-lcd-teal/5 to-transparent animate-gradient" style={{ animationDelay: "1.5s" }} />

      {/* Floating particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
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
      </div>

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

      <div className="hw-btn-wrap mb-6 animate-scale-in stagger-5 relative z-10">
        <a href="https://voila-nextjs.fly.dev" target="_blank" rel="noopener noreferrer" className="hw-btn text-sm md:text-base px-6 py-3 hover-lift animate-pulse-glow inline-flex items-center gap-2">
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
      {/* Inject animation styles */}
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

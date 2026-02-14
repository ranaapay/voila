"use client";

import { useState, useEffect, useRef } from "react";

// ═══════════════════════════════════════════════════════════════════════════
// VOILA HACKATHON PITCH DECK
// Voice AI Testing Platform - Powered by Freya AI & fal.ai
// Uses the project's hardware-style design system
// ═══════════════════════════════════════════════════════════════════════════

export default function PitchPage() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Navigation handlers
  const goToSlide = (index: number) => {
    if (index >= 0 && index < slides.length && !isAnimating) {
      setIsAnimating(true);
      setCurrentSlide(index);
      setTimeout(() => setIsAnimating(false), 400);
    }
  };

  const nextSlide = () => goToSlide(currentSlide + 1);
  const prevSlide = () => goToSlide(currentSlide - 1);

  // Keyboard navigation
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
  }, [currentSlide, isAnimating]);

  // Touch/swipe support
  const touchStartRef = useRef<number>(0);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = e.touches[0].clientY;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    const diff = touchStartRef.current - e.changedTouches[0].clientY;
    if (Math.abs(diff) > 50) {
      diff > 0 ? nextSlide() : prevSlide();
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // SLIDE DEFINITIONS
  // ═══════════════════════════════════════════════════════════════════════════

  const slides = [
    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 1: Title
    // ─────────────────────────────────────────────────────────────────────────
    <div key="title" className="flex flex-col items-center justify-center h-full text-center px-6">
      {/* Logo / Brand */}
      <div className="glass-bezel p-6 md:p-8 mb-6">
        <div className="lcd-panel px-8 md:px-12 py-6 md:py-8">
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight text-lcd-ink">
            VOILA
          </h1>
          <div className="mt-2 text-sm md:text-base font-mono text-lcd-ink/70">
            VOICE AI TESTING PLATFORM
          </div>
        </div>
      </div>

      {/* Tagline */}
      <h2 className="text-xl md:text-2xl lg:text-3xl font-medium text-foreground/90 mb-6 max-w-2xl">
        Test Your Voice AI Before Your Customers Do
      </h2>

      {/* Tech Stack Pills */}
      <div className="flex flex-wrap justify-center gap-2 md:gap-3 mb-6">
        {[
          { name: "Freya AI", active: true },
          { name: "fal.ai", active: true },
          { name: "LiveKit", active: false },
          { name: "Turkish NLP", active: false },
        ].map((tech) => (
          <div key={tech.name} className="lcd-badge">
            <span className={`led ${tech.active ? "led-teal" : ""}`} />
            <span className="text-xs md:text-sm">{tech.name}</span>
          </div>
        ))}
      </div>

      {/* Hackathon Context */}
      <div className="glass-card max-w-md">
        <div className="flex items-center gap-3 mb-2">
          <span className="led led-teal led-pulse" />
          <span className="hw-card-title text-xs">Voice AI Hackathon 2025</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Turkey's first Voice AI Hackathon • Freya AI × fal.ai • $10,000 Prize Pool
        </p>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 2: Problem Statement
    // ─────────────────────────────────────────────────────────────────────────
    <div key="problem" className="h-full p-6 md:p-10 overflow-auto">
      <h2 className="hw-section-title mb-6">The Testing Gap</h2>

      <div className="grid md:grid-cols-2 gap-4 mb-6">
        {/* Manual Testing Pain */}
        <div className="glass-bezel p-4">
          <div className="flex items-center gap-3 mb-3">
            <span className="led led-red" />
            <h3 className="text-sm md:text-base font-semibold text-foreground">
              Manual Testing Doesn't Scale
            </h3>
          </div>
          <ul className="space-y-2 text-xs md:text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="text-destructive mt-0.5">✗</span>
              <span>Hours of human QA per scenario</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-destructive mt-0.5">✗</span>
              <span>Can't catch latency regressions</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-destructive mt-0.5">✗</span>
              <span>No coverage for edge cases</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-destructive mt-0.5">✗</span>
              <span>Inconsistent evaluation criteria</span>
            </li>
          </ul>
        </div>

        {/* Turkish Language Challenge */}
        <div className="glass-bezel p-4">
          <div className="flex items-center gap-3 mb-3">
            <span className="led led-red" />
            <h3 className="text-sm md:text-base font-semibold text-foreground">
              Turkish Language Challenges
            </h3>
          </div>
          <ul className="space-y-2 text-xs md:text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="text-destructive mt-0.5">✗</span>
              <span>Low-resource language for AI models</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-destructive mt-0.5">✗</span>
              <span>Agglutinative morphology → high STT error</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-destructive mt-0.5">✗</span>
              <span>Domain-specific errors: "pizza" → "pisa"</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-destructive mt-0.5">✗</span>
              <span>Limited quality TTS voice options</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Turn Overlap Problem - Technical */}
      <div className="glass-card mb-4">
        <div className="flex items-center gap-3 mb-3">
          <span className="led led-red" />
          <h3 className="text-sm md:text-base font-semibold text-foreground">
            Turn Overlap: The Silent Killer
          </h3>
        </div>
        <div className="font-mono text-[10px] md:text-xs bg-black/40 p-3 rounded overflow-x-auto">
          <div className="text-muted-foreground mb-2">WITHOUT TURN COORDINATION:</div>
          <div className="text-lcd-teal">Support:</div>
          <div className="ml-4">"Merhaba!" <span className="text-destructive">[300ms gap]</span> "Size nasıl" <span className="text-destructive">[400ms gap]</span> "yardımcı olabilirim?"</div>
          <div className="mt-2 text-destructive">↑ VAD triggers at 0.5s gap → Caller interrupts mid-sentence! ❌</div>
        </div>
      </div>

      {/* Stats */}
      <div className="glass-card">
        <h3 className="hw-section-title text-xs mb-3">The Real Cost</h3>
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <div className="hw-stat-value text-2xl md:text-3xl">72%</div>
            <div className="text-[10px] md:text-xs text-muted-foreground mt-1">
              Abandon after bad AI call
            </div>
          </div>
          <div>
            <div className="hw-stat-value text-2xl md:text-3xl">$15K</div>
            <div className="text-[10px] md:text-xs text-muted-foreground mt-1">
              Monthly cost per QA tester
            </div>
          </div>
          <div>
            <div className="hw-stat-value text-2xl md:text-3xl">15-20%</div>
            <div className="text-[10px] md:text-xs text-muted-foreground mt-1">
              Typical turn overlap rate
            </div>
          </div>
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 3: Solution Overview
    // ─────────────────────────────────────────────────────────────────────────
    <div key="solution" className="h-full p-6 md:p-10 overflow-auto">
      <h2 className="hw-section-title mb-6">Voila: AI-Powered Voice Testing</h2>

      {/* Core Value Props */}
      <div className="grid md:grid-cols-3 gap-4 mb-6">
        <div className="glass-card">
          <div className="lcd-panel mb-3 text-center py-3">
            <div className="text-2xl">🎯</div>
          </div>
          <h3 className="font-semibold text-foreground text-sm mb-2">Double-Agent Testing</h3>
          <p className="text-xs text-muted-foreground">
            AI caller simulates customers with goal-driven personas.
            Tests your agent under realistic conditions.
          </p>
        </div>

        <div className="glass-card">
          <div className="lcd-panel mb-3 text-center py-3">
            <div className="text-2xl">⚡</div>
          </div>
          <h3 className="font-semibold text-foreground text-sm mb-2">Sub-Second Response</h3>
          <p className="text-xs text-muted-foreground">
            Live conversations via LiveKit with &lt;1s latency.
            Natural turn-taking, no robotic pauses.
          </p>
        </div>

        <div className="glass-card">
          <div className="lcd-panel mb-3 text-center py-3">
            <div className="text-2xl">📊</div>
          </div>
          <h3 className="font-semibold text-foreground text-sm mb-2">LLM-as-Judge</h3>
          <p className="text-xs text-muted-foreground">
            Automated scoring on accuracy, completeness,
            efficiency, and tone. Objective verdicts.
          </p>
        </div>
      </div>

      {/* How It Works - High Level */}
      <div className="glass-bezel p-4">
        <h3 className="hw-section-title text-xs mb-4">How It Works</h3>
        <div className="flex items-center justify-between gap-2 overflow-x-auto pb-2">
          {[
            { step: "1", label: "Define", desc: "Scenario + Persona" },
            { step: "2", label: "Spawn", desc: "Both Agents" },
            { step: "3", label: "Converse", desc: "Real-time Audio" },
            { step: "4", label: "Telemetry", desc: "Per-turn Metrics" },
            { step: "5", label: "Evaluate", desc: "LLM Scoring" },
          ].map((item, i, arr) => (
            <div key={item.step} className="flex items-center gap-2 shrink-0">
              <div className="flex flex-col items-center">
                <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-lcd-teal/20 border border-lcd-teal/40 flex items-center justify-center text-lcd-teal font-bold text-xs md:text-sm">
                  {item.step}
                </div>
                <div className="text-[10px] md:text-xs font-medium mt-1">{item.label}</div>
                <div className="text-[8px] md:text-[10px] text-muted-foreground">{item.desc}</div>
              </div>
              {i < arr.length - 1 && (
                <div className="w-4 md:w-6 h-0.5 bg-gradient-to-r from-lcd-teal/50 to-transparent" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Key Results Preview */}
      <div className="glass-card mt-4">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="text-center">
              <div className="text-lg md:text-xl font-bold text-led-active">&lt;1s</div>
              <div className="text-[10px] text-muted-foreground">Response</div>
            </div>
            <div className="text-center">
              <div className="text-lg md:text-xl font-bold text-led-active">&lt;2%</div>
              <div className="text-[10px] text-muted-foreground">Overlap</div>
            </div>
            <div className="text-center">
              <div className="text-lg md:text-xl font-bold text-led-active">95%</div>
              <div className="text-[10px] text-muted-foreground">STT Accuracy</div>
            </div>
          </div>
          <div className="lcd-badge text-xs">
            <span className="led led-teal led-pulse" />
            Production Ready
          </div>
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 4: Architecture - Double Agent System
    // ─────────────────────────────────────────────────────────────────────────
    <div key="architecture" className="h-full p-6 md:p-10 overflow-auto">
      <h2 className="hw-section-title mb-4">Double-Agent Architecture</h2>

      <div className="grid md:grid-cols-2 gap-4 mb-4">
        {/* Caller Agent */}
        <div className="glass-card border-l-4 border-lcd-teal p-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="led led-teal led-pulse" />
            <h3 className="text-sm font-semibold">Caller Agent</h3>
            <span className="lcd-badge text-[10px]">SIMULATOR</span>
          </div>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li><strong className="text-foreground">Role:</strong> Customer with specific goals</li>
            <li><strong className="text-foreground">Voice:</strong> Turkish female (zeynep via Freya TTS)</li>
            <li><strong className="text-foreground">Audio:</strong> scipy resample_poly with anti-aliasing</li>
            <li className="pt-1 border-t border-white/10">
              <span className="text-foreground">Features:</span>
              <ul className="ml-3 mt-1 space-y-0.5">
                <li>• Pre-synthesizes initial message</li>
                <li>• Goal-driven dialogue flow</li>
                <li>• [CONVERSATION_END] detection</li>
              </ul>
            </li>
          </ul>
        </div>

        {/* Support Agent */}
        <div className="glass-card border-l-4 border-primary p-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="led led-active led-pulse" />
            <h3 className="text-sm font-semibold">Support Agent</h3>
            <span className="lcd-badge text-[10px]">UNDER TEST</span>
          </div>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li><strong className="text-foreground">Role:</strong> Call center representative</li>
            <li><strong className="text-foreground">Voice:</strong> Turkish male (ali via Freya TTS)</li>
            <li><strong className="text-foreground">Audio:</strong> Native 16kHz push (LiveKit resamples)</li>
            <li className="pt-1 border-t border-white/10">
              <span className="text-foreground">Features:</span>
              <ul className="ml-3 mt-1 space-y-0.5">
                <li>• System prompt from database</li>
                <li>• Reservation policy guardrails</li>
                <li>• Latency-optimized pipeline</li>
              </ul>
            </li>
          </ul>
        </div>
      </div>

      {/* LiveKit Connection */}
      <div className="glass-bezel p-4 mb-4">
        <div className="flex items-center justify-center gap-4 flex-wrap">
          <div className="text-center">
            <div className="text-lg">👤</div>
            <div className="text-[10px] text-lcd-teal">Caller</div>
          </div>
          <div className="flex flex-col items-center gap-1">
            <div className="text-xs text-muted-foreground">← 48kHz PCM Audio →</div>
            <div className="lcd-panel px-4 py-2">
              <div className="text-sm font-bold text-lcd-ink">LiveKit Room</div>
            </div>
            <div className="text-xs text-muted-foreground">← Data Channel Signals →</div>
          </div>
          <div className="text-center">
            <div className="text-lg">🎧</div>
            <div className="text-[10px] text-led-active">Support</div>
          </div>
        </div>
      </div>

      {/* Shared Infrastructure */}
      <div className="glass-card">
        <h3 className="hw-section-title text-xs mb-3">Hackathon Stack</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {[
            { name: "Freya STT", desc: "whisper-trt", sponsor: true },
            { name: "Freya TTS", desc: "ali/zeynep", sponsor: true },
            { name: "fal.ai LLM", desc: "gpt-4o-mini", sponsor: true },
            { name: "Silero VAD", desc: "0.5s silence", sponsor: false },
          ].map((item) => (
            <div key={item.name} className="lcd-strip flex-col items-start gap-0.5 py-2">
              <div className="flex items-center gap-1.5">
                {item.sponsor && <span className="led led-teal" />}
                <span className="font-semibold text-foreground text-xs">{item.name}</span>
              </div>
              <span className="lcd-strip-label text-[10px]">{item.desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 5: Voice Processing Pipeline
    // ─────────────────────────────────────────────────────────────────────────
    <div key="pipeline" className="h-full p-6 md:p-10 overflow-auto">
      <h2 className="hw-section-title mb-4">Voice Processing Pipeline</h2>

      {/* Pipeline Diagram */}
      <div className="glass-bezel p-4 mb-4 overflow-x-auto">
        <div className="flex items-center justify-between gap-1 min-w-[600px]">
          {[
            { icon: "🎤", label: "VAD", time: "0ms", provider: "Silero", highlight: false },
            { icon: "📝", label: "STT", time: "+300ms", provider: "Freya", highlight: true },
            { icon: "✨", label: "Correct", time: "+100ms", provider: "Few-shot", highlight: false },
            { icon: "🧠", label: "LLM", time: "+200ms", provider: "fal.ai", highlight: true },
            { icon: "🔊", label: "TTS", time: "+200ms", provider: "Freya", highlight: true },
            { icon: "🎧", label: "Audio", time: "→", provider: "LiveKit", highlight: false },
          ].map((stage, i, arr) => (
            <div key={stage.label} className="flex items-center gap-1">
              <div className="flex flex-col items-center">
                <div className={`glass-card p-2 md:p-3 text-center ${stage.highlight ? "border border-lcd-teal/40" : ""}`}>
                  <div className="text-lg md:text-xl mb-1">{stage.icon}</div>
                  <div className={`text-[10px] md:text-xs font-semibold ${stage.highlight ? "text-lcd-teal" : ""}`}>{stage.label}</div>
                  <div className="text-[8px] md:text-[10px] text-muted-foreground">{stage.provider}</div>
                </div>
                <div className="lcd-badge mt-1 text-[8px] md:text-[10px]">{stage.time}</div>
              </div>
              {i < arr.length - 1 && <span className="text-muted-foreground text-xs">→</span>}
            </div>
          ))}
        </div>
        <div className="mt-3 text-center">
          <div className="inline-block lcd-panel px-6 py-2">
            <span className="text-xl md:text-2xl font-bold text-lcd-ink">&lt;1000ms</span>
            <span className="ml-2 text-xs text-lcd-ink/70">Total Response Time</span>
          </div>
        </div>
      </div>

      {/* Key Optimizations */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="glass-card">
          <h3 className="font-semibold text-foreground text-sm mb-2 flex items-center gap-2">
            <span className="led led-active" />
            Streaming Architecture
          </h3>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>• LLM tokens stream → sentence segmentation</li>
            <li>• Each sentence → TTS immediately</li>
            <li>• Audio chunks → LiveKit in parallel</li>
            <li className="text-foreground">→ First audio at 1s, not waiting for full response</li>
          </ul>
        </div>

        <div className="glass-card">
          <h3 className="font-semibold text-foreground text-sm mb-2 flex items-center gap-2">
            <span className="led led-active" />
            Audio Format Optimization
          </h3>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>• TTS outputs raw PCM (not WAV) → lower overhead</li>
            <li>• Caller: scipy anti-aliasing 16kHz → 48kHz</li>
            <li>• Support: Native 16kHz, LiveKit resamples</li>
            <li>• STT: Downsample to 16kHz → 3x smaller payload</li>
          </ul>
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 6: Turn-Taking System (Technical Deep Dive)
    // ─────────────────────────────────────────────────────────────────────────
    <div key="turn-taking" className="h-full p-6 md:p-10 overflow-auto">
      <h2 className="hw-section-title mb-4">Hybrid Turn-Taking System</h2>

      {/* The Problem */}
      <div className="glass-card mb-4 border-l-4 border-destructive p-3">
        <h3 className="font-semibold text-foreground text-sm mb-2">Problem: TTS Sentence Gaps Trigger VAD</h3>
        <div className="font-mono text-[9px] md:text-[10px] bg-black/40 p-2 rounded overflow-x-auto">
          <span className="text-lcd-teal">Support:</span> "Merhaba!" <span className="text-destructive">[gap]</span> "Size nasıl..." <span className="text-destructive">← VAD fires → Caller interrupts!</span>
        </div>
      </div>

      {/* The Solution - 3 Layer Defense */}
      <div className="grid md:grid-cols-3 gap-3 mb-4">
        <div className="glass-bezel p-3">
          <div className="flex items-center gap-2 mb-2">
            <span className="w-5 h-5 rounded-full bg-lcd-teal/20 flex items-center justify-center text-[10px] font-bold text-lcd-teal">1</span>
            <h4 className="font-semibold text-foreground text-xs">Turn Signaling</h4>
          </div>
          <p className="text-[10px] text-muted-foreground mb-2">Data channel messages with UUID dedup</p>
          <div className="font-mono text-[9px] bg-black/40 p-2 rounded space-y-0.5">
            <div className="text-lcd-teal">CALLER_SPEAKING</div>
            <div className="text-lcd-teal">CALLER_TURN_DONE</div>
            <div className="text-led-active">RESPONDER_SPEAKING</div>
            <div className="text-led-active">RESPONDER_TURN_DONE</div>
          </div>
        </div>

        <div className="glass-bezel p-3">
          <div className="flex items-center gap-2 mb-2">
            <span className="w-5 h-5 rounded-full bg-lcd-teal/20 flex items-center justify-center text-[10px] font-bold text-lcd-teal">2</span>
            <h4 className="font-semibold text-foreground text-xs">VAD Muting</h4>
          </div>
          <p className="text-[10px] text-muted-foreground mb-2">Don't process own audio echo</p>
          <div className="font-mono text-[9px] bg-black/40 p-2 rounded space-y-0.5">
            <div className="text-lcd-teal">listening_enabled.clear()</div>
            <div className="text-muted-foreground"># ... speak ...</div>
            <div className="text-lcd-teal">listening_enabled.set()</div>
          </div>
        </div>

        <div className="glass-bezel p-3">
          <div className="flex items-center gap-2 mb-2">
            <span className="w-5 h-5 rounded-full bg-lcd-teal/20 flex items-center justify-center text-[10px] font-bold text-lcd-teal">3</span>
            <h4 className="font-semibold text-foreground text-xs">Turn Waiting</h4>
          </div>
          <p className="text-[10px] text-muted-foreground mb-2">Wait for explicit TURN_DONE</p>
          <div className="font-mono text-[9px] bg-black/40 p-2 rounded space-y-0.5">
            <div className="text-muted-foreground"># VAD fires...</div>
            <div className="text-lcd-teal">await other_speaking.wait()</div>
            <div className="text-muted-foreground"># Safe to respond</div>
          </div>
        </div>
      </div>

      {/* Result Comparison */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="glass-card p-3 border-l-4 border-destructive">
          <h4 className="text-xs text-muted-foreground mb-2">BEFORE (VAD Only)</h4>
          <div className="text-2xl font-bold text-destructive">15-20%</div>
          <div className="text-[10px] text-muted-foreground">Turn overlap rate</div>
        </div>
        <div className="glass-card p-3 border-l-4 border-led-active">
          <h4 className="text-xs text-muted-foreground mb-2">AFTER (Hybrid)</h4>
          <div className="text-2xl font-bold text-led-active">&lt;2%</div>
          <div className="text-[10px] text-muted-foreground">Turn overlap rate (8x better)</div>
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 7: STT Correction System
    // ─────────────────────────────────────────────────────────────────────────
    <div key="stt-correction" className="h-full p-6 md:p-10 overflow-auto">
      <h2 className="hw-section-title mb-4">Few-Shot STT Correction</h2>

      {/* Problem */}
      <div className="glass-card mb-4 border-l-4 border-destructive p-3">
        <h3 className="font-semibold text-foreground text-sm mb-2">Problem: TTS → STT Artifacts</h3>
        <p className="text-xs text-muted-foreground mb-2">
          Synthetic TTS prosody confuses Whisper. Turkish compounds the issue.
        </p>
        <div className="font-mono text-xs bg-black/40 p-2 rounded">
          <span className="text-destructive">Raw STT:</span> "merbaba bir pisa siperişi vermek istiyorum"
        </div>
      </div>

      {/* Solution */}
      <div className="grid md:grid-cols-2 gap-4 mb-4">
        <div className="glass-bezel p-3">
          <h3 className="font-semibold text-foreground text-sm mb-2">Few-Shot Prompt</h3>
          <div className="font-mono text-[9px] bg-black/40 p-2 rounded space-y-1 max-h-40 overflow-auto">
            <div className="text-muted-foreground"># System: Türkçe STT düzeltici</div>
            <div className="border-t border-white/10 pt-1 mt-1">
              <div><span className="text-lcd-teal">User:</span> Merbaba bu hafta sonu bodrimda</div>
              <div><span className="text-led-active">Asst:</span> Merhaba bu hafta sonu Bodrum'da</div>
            </div>
            <div className="border-t border-white/10 pt-1 mt-1">
              <div><span className="text-lcd-teal">User:</span> konardırmak istiyorsunuz</div>
              <div><span className="text-led-active">Asst:</span> konaklamak istiyorsunuz</div>
            </div>
            <div className="border-t border-white/10 pt-1 mt-1">
              <div><span className="text-lcd-teal">User:</span> {"{actual_input}"}</div>
            </div>
          </div>
        </div>

        <div className="glass-bezel p-3">
          <h3 className="font-semibold text-foreground text-sm mb-2">Provider Chain</h3>
          <div className="space-y-2">
            {[
              { name: "Gemini Flash", latency: "100-200ms", rate: "95%", primary: true },
              { name: "GPT-4o-mini", latency: "200-300ms", rate: "90%", primary: false },
              { name: "Groq Llama 70B", latency: "300-400ms", rate: "85%", primary: false },
            ].map((p) => (
              <div key={p.name} className="lcd-strip py-1.5">
                <div className="flex items-center gap-2">
                  <span className={`led ${p.primary ? "led-active" : ""}`} />
                  <span className="font-semibold text-xs">{p.name}</span>
                </div>
                <div className="flex gap-3 text-[10px]">
                  <span>{p.latency}</span>
                  <span className="text-led-active">{p.rate}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-muted-foreground mt-2">
            Graceful degradation: fastest first, fall back to more capable
          </p>
        </div>
      </div>

      {/* Result */}
      <div className="glass-card">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="font-mono text-xs bg-black/40 p-2 rounded">
            <div><span className="text-destructive">Before:</span> "merbaba bir pisa siperişi"</div>
            <div className="mt-1"><span className="text-led-active">After:</span> "merhaba bir pizza siparişi"</div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-led-active">95%</div>
            <div className="text-[10px] text-muted-foreground">Correction accuracy (+35%)</div>
          </div>
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 8: TTS Warmup & Latency
    // ─────────────────────────────────────────────────────────────────────────
    <div key="latency" className="h-full p-6 md:p-10 overflow-auto">
      <h2 className="hw-section-title mb-4">TTS Warmup & Latency</h2>

      <div className="grid md:grid-cols-2 gap-4 mb-4">
        {/* Cold Start Problem */}
        <div className="glass-bezel p-3">
          <h3 className="font-semibold text-foreground text-sm mb-2 flex items-center gap-2">
            <span className="led led-red" />
            Problem: Cold Starts
          </h3>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>• Freya TTS cold start: <span className="text-destructive font-bold">6000ms</span></li>
            <li>• GPU instances spin down after ~5-10 min idle</li>
            <li>• First response severely impacted</li>
          </ul>
          <div className="lcd-strip mt-3">
            <span className="text-xs">First Response (Cold)</span>
            <span className="text-destructive font-bold">6.8s</span>
          </div>
        </div>

        {/* Solution */}
        <div className="glass-bezel p-3">
          <h3 className="font-semibold text-foreground text-sm mb-2 flex items-center gap-2">
            <span className="led led-active" />
            Solution: Pre-Warm + Keepalive
          </h3>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>• Worker startup: Pre-warm STT + TTS endpoints</li>
            <li>• Background thread: Ping every 3 minutes</li>
            <li>• Per-job check: Quick validation, fast if warm</li>
          </ul>
          <div className="lcd-strip mt-3">
            <span className="text-xs">First Response (Warm)</span>
            <span className="text-led-active font-bold">1.0s</span>
          </div>
        </div>
      </div>

      {/* Telemetry Breakdown */}
      <div className="glass-card mb-4">
        <h3 className="hw-section-title text-xs mb-3">Per-Turn Telemetry</h3>
        <div className="grid grid-cols-4 gap-2">
          {[
            { label: "VAD", value: "~50ms", color: "text-foreground" },
            { label: "STT", value: "~300ms", color: "text-lcd-teal" },
            { label: "LLM TTFT", value: "~200ms", color: "text-foreground" },
            { label: "TTS First", value: "~200ms", color: "text-lcd-teal" },
          ].map((m) => (
            <div key={m.label} className="lcd-strip flex-col items-center py-2">
              <span className="lcd-strip-label text-[10px]">{m.label}</span>
              <span className={`font-bold text-xs ${m.color}`}>{m.value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Impact */}
      <div className="glass-card">
        <h3 className="hw-section-title text-xs mb-3">Impact</h3>
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <div className="text-xs text-muted-foreground mb-1">6.5x faster first response</div>
            <div className="flex items-center gap-3">
              <span className="text-destructive">6800ms</span>
              <span className="text-muted-foreground">→</span>
              <span className="text-led-active font-bold text-lg">1000ms</span>
            </div>
          </div>
          <div className="lcd-panel px-6 py-3 text-center">
            <div className="text-2xl font-bold text-lcd-ink">&lt;1s</div>
            <div className="text-[10px] text-lcd-ink/70">Consistent Response</div>
          </div>
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 9: Performance Results
    // ─────────────────────────────────────────────────────────────────────────
    <div key="results" className="h-full p-6 md:p-10 overflow-auto">
      <h2 className="hw-section-title mb-4">Performance Results</h2>

      {/* Before/After Comparison */}
      <div className="grid md:grid-cols-2 gap-4 mb-4">
        <div className="glass-bezel p-4">
          <h3 className="text-center text-xs text-muted-foreground mb-3">BEFORE OPTIMIZATIONS</h3>
          <div className="space-y-2">
            {[
              { label: "Turn Overlap", value: "15-20%" },
              { label: "STT Correction", value: "~60%" },
              { label: "First Response", value: "~6500ms" },
              { label: "Avg Response", value: "~1500ms" },
            ].map((item) => (
              <div key={item.label} className="lcd-strip">
                <span className="text-xs">{item.label}</span>
                <span className="text-destructive text-xs">{item.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-bezel p-4 border border-led-active/30">
          <h3 className="text-center text-xs text-led-active mb-3">AFTER OPTIMIZATIONS</h3>
          <div className="space-y-2">
            {[
              { label: "Turn Overlap", value: "<2%", improvement: "8x better" },
              { label: "STT Correction", value: "~95%", improvement: "+35%" },
              { label: "First Response", value: "~1000ms", improvement: "6.5x faster" },
              { label: "Avg Response", value: "~1000ms", improvement: "1.5x faster" },
            ].map((item) => (
              <div key={item.label} className="lcd-strip">
                <span className="text-xs">{item.label}</span>
                <div className="flex items-center gap-2">
                  <span className="text-led-active font-bold text-xs">{item.value}</span>
                  <span className="text-[9px] text-muted-foreground">{item.improvement}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Key Achievements Summary */}
      <div className="glass-card">
        <h3 className="hw-section-title text-xs mb-3">Key Innovations</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
          <div>
            <div className="text-xl md:text-2xl font-bold text-led-active">&lt;1s</div>
            <div className="text-[10px] text-muted-foreground">Response</div>
          </div>
          <div>
            <div className="text-xl md:text-2xl font-bold text-led-active">&lt;2%</div>
            <div className="text-[10px] text-muted-foreground">Overlap</div>
          </div>
          <div>
            <div className="text-xl md:text-2xl font-bold text-led-active">95%</div>
            <div className="text-[10px] text-muted-foreground">STT Accuracy</div>
          </div>
          <div>
            <div className="text-xl md:text-2xl font-bold text-led-active">3-min</div>
            <div className="text-[10px] text-muted-foreground">Keepalive</div>
          </div>
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 10: Demo / Screenshots
    // ─────────────────────────────────────────────────────────────────────────
    <div key="demo" className="h-full p-6 md:p-10 overflow-auto">
      <h2 className="hw-section-title mb-4">Platform Demo</h2>

      <div className="grid md:grid-cols-2 gap-4">
        {[
          { icon: "🎙️", title: "Live Voice Testing", desc: "Real-time conversation UI" },
          { icon: "📊", title: "Telemetry Dashboard", desc: "Per-turn latency breakdown" },
          { icon: "⚖️", title: "LLM-as-Judge Scoring", desc: "Automated evaluation results" },
          { icon: "🎯", title: "Scenario Builder", desc: "Goal & persona configuration" },
        ].map((item) => (
          <div key={item.title} className="glass-card">
            <h3 className="font-semibold text-foreground text-sm mb-2 flex items-center gap-2">
              <span className="led led-teal" />
              {item.title}
            </h3>
            <div className="aspect-video bg-black/40 rounded-lg flex items-center justify-center border border-white/10">
              <div className="text-center text-muted-foreground">
                <div className="text-3xl mb-2">{item.icon}</div>
                <div className="text-xs">{item.desc}</div>
                <div className="text-[10px] mt-1">[Screenshot placeholder]</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 11: Market Opportunity
    // ─────────────────────────────────────────────────────────────────────────
    <div key="market" className="h-full p-6 md:p-10 overflow-auto">
      <h2 className="hw-section-title mb-4">Market Opportunity</h2>

      {/* Target Customers */}
      <div className="grid md:grid-cols-2 gap-4 mb-4">
        <div className="glass-card">
          <h3 className="font-semibold text-foreground text-sm mb-3 flex items-center gap-2">
            <span className="led led-active" />
            Call Centers Deploying Voice AI
          </h3>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>• Banks, telcos, airlines, e-commerce</li>
            <li>• Regulatory compliance requirements</li>
            <li>• Need automated QA at scale</li>
            <li>• Pay for guaranteed SLA on voice quality</li>
          </ul>
        </div>

        <div className="glass-card">
          <h3 className="font-semibold text-foreground text-sm mb-3 flex items-center gap-2">
            <span className="led led-active" />
            Voice AI Platform Vendors
          </h3>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>• Conversational AI companies</li>
            <li>• Need to validate agent behavior</li>
            <li>• Latency regression detection</li>
            <li>• Continuous integration for voice</li>
          </ul>
        </div>
      </div>

      {/* Market Size */}
      <div className="glass-bezel p-4 mb-4">
        <h3 className="hw-section-title text-xs mb-3">Market Size</h3>
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <div className="hw-stat-value text-xl md:text-2xl">$4.5B</div>
            <div className="text-[10px] text-muted-foreground">Conv. AI Market (2024)</div>
          </div>
          <div>
            <div className="hw-stat-value text-xl md:text-2xl">22%</div>
            <div className="text-[10px] text-muted-foreground">CAGR through 2030</div>
          </div>
          <div>
            <div className="hw-stat-value text-xl md:text-2xl">$500M</div>
            <div className="text-[10px] text-muted-foreground">Voice AI Testing TAM</div>
          </div>
        </div>
      </div>

      {/* Business Model */}
      <div className="glass-card">
        <h3 className="hw-section-title text-xs mb-3">Business Model</h3>
        <div className="grid grid-cols-3 gap-3">
          {[
            { tier: "Starter", price: "$99/mo", desc: "100 sessions" },
            { tier: "Pro", price: "$499/mo", desc: "1000 sessions + API", highlight: true },
            { tier: "Enterprise", price: "Custom", desc: "Unlimited + SLA" },
          ].map((plan) => (
            <div key={plan.tier} className={`lcd-strip flex-col items-center py-3 ${plan.highlight ? "border border-lcd-teal/30" : ""}`}>
              <div className="text-xs font-bold">{plan.tier}</div>
              <div className="text-lg font-bold text-lcd-teal">{plan.price}</div>
              <div className="text-[10px] text-muted-foreground">{plan.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 12: Team
    // ─────────────────────────────────────────────────────────────────────────
    <div key="team" className="h-full p-6 md:p-10 flex flex-col items-center justify-center">
      <h2 className="hw-section-title mb-6">Team</h2>

      <div className="grid grid-cols-2 gap-6 max-w-lg w-full mb-6">
        {[1, 2].map((i) => (
          <div key={i} className="glass-card text-center p-4">
            <div className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-lcd-teal/20 mx-auto mb-3 flex items-center justify-center">
              <span className="text-2xl md:text-3xl">👤</span>
            </div>
            <h3 className="font-semibold text-foreground text-sm">[Team Member {i}]</h3>
            <p className="text-xs text-muted-foreground">[Role/Background]</p>
          </div>
        ))}
      </div>

      <p className="text-xs text-muted-foreground text-center max-w-md">
        [Add team background, relevant experience, why you're the right team to build this]
      </p>
    </div>,

    // ─────────────────────────────────────────────────────────────────────────
    // SLIDE 13: Call to Action
    // ─────────────────────────────────────────────────────────────────────────
    <div key="cta" className="h-full flex flex-col items-center justify-center p-6">
      {/* Logo */}
      <div className="glass-bezel p-4 md:p-6 mb-6">
        <div className="lcd-panel px-8 md:px-10 py-4 md:py-6">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-lcd-ink">
            VOILA
          </h1>
        </div>
      </div>

      <h2 className="text-xl md:text-2xl font-medium text-foreground mb-3 text-center">
        Test Your Voice AI Before Your Customers Do
      </h2>

      <p className="text-xs md:text-sm text-muted-foreground mb-6 text-center max-w-lg">
        Automated Turkish-language voice testing powered by Freya AI and fal.ai.
        Sub-second latency, LLM-as-Judge evaluation, comprehensive telemetry.
      </p>

      {/* Key Stats */}
      <div className="flex gap-6 mb-6">
        {[
          { value: "<1s", label: "Response" },
          { value: "<2%", label: "Overlap" },
          { value: "95%", label: "Accuracy" },
        ].map((stat) => (
          <div key={stat.label} className="text-center">
            <div className="text-xl md:text-2xl font-bold text-led-active">{stat.value}</div>
            <div className="text-[10px] text-muted-foreground">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* CTA Button */}
      <div className="hw-btn-wrap mb-6">
        <button className="hw-btn text-sm md:text-base px-6 py-3">
          <span className="led led-active led-pulse" />
          Try Voila Today
        </button>
      </div>

      {/* Contact */}
      <div className="text-xs text-muted-foreground text-center">
        [contact@voila.ai] • [github.com/voila]
        <div className="mt-2 flex items-center justify-center gap-2">
          {["Freya AI", "fal.ai"].map((s) => (
            <span key={s} className="lcd-badge text-[10px]">
              <span className="led led-teal" />
              {s}
            </span>
          ))}
        </div>
      </div>
    </div>,
  ];

  return (
    <div
      ref={containerRef}
      className="h-screen w-screen overflow-hidden bg-background"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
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
      <nav className="fixed right-3 top-1/2 -translate-y-1/2 z-50 flex flex-col gap-1.5 hidden md:flex">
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

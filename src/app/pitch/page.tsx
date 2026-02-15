"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Target,
  Rocket,
  Bot,
  BarChart3,
  DollarSign,
  Wrench,
  TrendingUp,
  Clock,
  Users,
  Palette,
  Lightbulb,
  Zap,
  Building2,
  CheckCircle,
  XCircle,
  Mic,
  Sparkles,
  Cpu,
  Volume2,
  Globe,
  Check,
  X,
} from "lucide-react";

// ═══════════════════════════════════════════════════════════════════════════
// VOILA HACKATHON PITCH DECK v6
// Fixed: Centered, compact content - NOT stretched to fill viewport
// ═══════════════════════════════════════════════════════════════════════════

const animationStyles = `
  @keyframes float {
    0%, 100% { transform: translateY(0px) rotate(0deg); }
    25% { transform: translateY(-8px) rotate(1deg); }
    75% { transform: translateY(-4px) rotate(-1deg); }
  }
  @keyframes pulse-glow {
    0%, 100% { box-shadow: 0 0 20px rgba(0, 255, 204, 0.2), 0 0 40px rgba(0, 255, 204, 0.1); }
    50% { box-shadow: 0 0 30px rgba(0, 255, 204, 0.4), 0 0 60px rgba(0, 255, 204, 0.2); }
  }
  @keyframes slide-up {
    0% { opacity: 0; transform: translateY(20px); }
    100% { opacity: 1; transform: translateY(0); }
  }
  @keyframes scale-in {
    0% { opacity: 0; transform: scale(0.95); }
    100% { opacity: 1; transform: scale(1); }
  }
  @keyframes aurora {
    0% {
      background-position: 0% 50%;
      filter: hue-rotate(0deg);
    }
    25% {
      background-position: 50% 100%;
      filter: hue-rotate(15deg);
    }
    50% {
      background-position: 100% 50%;
      filter: hue-rotate(0deg);
    }
    75% {
      background-position: 50% 0%;
      filter: hue-rotate(-15deg);
    }
    100% {
      background-position: 0% 50%;
      filter: hue-rotate(0deg);
    }
  }
  @keyframes blob-move {
    0%, 100% { transform: translate(0, 0) scale(1); }
    25% { transform: translate(20px, -30px) scale(1.1); }
    50% { transform: translate(-20px, 20px) scale(0.9); }
    75% { transform: translate(30px, 10px) scale(1.05); }
  }
  @keyframes flow-pulse {
    0%, 100% { opacity: 0.4; transform: scale(1); }
    50% { opacity: 1; transform: scale(1.1); }
  }
  .animate-float { animation: float 4s ease-in-out infinite; }
  .animate-pulse-glow { animation: pulse-glow 2.5s ease-in-out infinite; }
  .animate-slide-up { animation: slide-up 0.5s ease-out forwards; }
  .animate-scale-in { animation: scale-in 0.4s ease-out forwards; }
  .animate-aurora {
    background: radial-gradient(ellipse at 20% 20%, rgba(0, 255, 204, 0.15) 0%, transparent 50%),
                radial-gradient(ellipse at 80% 80%, rgba(168, 85, 247, 0.15) 0%, transparent 50%),
                radial-gradient(ellipse at 40% 80%, rgba(59, 130, 246, 0.1) 0%, transparent 40%),
                radial-gradient(ellipse at 80% 20%, rgba(0, 255, 204, 0.1) 0%, transparent 40%);
    background-size: 200% 200%;
    animation: aurora 6s ease-in-out infinite;
  }
  .blob {
    position: absolute;
    border-radius: 50%;
    filter: blur(60px);
    animation: blob-move 8s ease-in-out infinite;
  }
  .blob-1 {
    width: 300px;
    height: 300px;
    background: rgba(0, 255, 204, 0.12);
    top: 10%;
    left: 10%;
  }
  .blob-2 {
    width: 250px;
    height: 250px;
    background: rgba(168, 85, 247, 0.12);
    bottom: 20%;
    right: 15%;
    animation-delay: -2s;
  }
  .blob-3 {
    width: 200px;
    height: 200px;
    background: rgba(59, 130, 246, 0.1);
    top: 50%;
    right: 30%;
    animation-delay: -4s;
  }
  .flow-arrow { animation: flow-pulse 1.5s ease-in-out infinite; }
  .stagger-1 { animation-delay: 0.05s; opacity: 0; }
  .stagger-2 { animation-delay: 0.1s; opacity: 0; }
  .stagger-3 { animation-delay: 0.15s; opacity: 0; }
  .stagger-4 { animation-delay: 0.2s; opacity: 0; }
  .hover-lift { transition: transform 0.2s ease; }
  .hover-lift:hover { transform: translateY(-2px); }
`;

// ═══════════════════════════════════════════════════════════════════════════
// CUSTOM DIAGRAM COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════

function FlowNode({ children, color = "teal", className = "" }: { children: React.ReactNode; color?: "teal" | "purple" | "orange" | "blue"; className?: string }) {
  const colors = {
    teal: "border-lcd-teal bg-lcd-teal/10 text-lcd-teal",
    purple: "border-purple-400 bg-purple-400/10 text-purple-400",
    orange: "border-orange-400 bg-orange-400/10 text-orange-400",
    blue: "border-blue-400 bg-blue-400/10 text-blue-400",
  };
  return (
    <div className={`px-2 py-1 border rounded text-[10px] font-semibold ${colors[color]} ${className}`}>
      {children}
    </div>
  );
}

function Arrow({ className = "" }: { className?: string }) {
  return <span className={`text-lcd-teal/60 text-sm flow-arrow ${className}`}>→</span>;
}

function ArchitectureDiagram() {
  return (
    <div className="flex items-center justify-center gap-3">
      <div className="flex flex-col items-center gap-1 p-2 border border-lcd-teal/30 rounded-lg bg-lcd-teal/5">
        <div className="text-[8px] text-muted-foreground">Orchestrator</div>
        <FlowNode>Next.js</FlowNode>
      </div>
      <div className="flex flex-col items-center gap-1">
        <Arrow />
        <span className="text-[7px] text-muted-foreground">spawn</span>
      </div>
      <div className="flex flex-col items-center gap-2 p-2 border border-purple-400/30 rounded-lg bg-purple-400/5">
        <div className="text-[8px] text-muted-foreground">Agents</div>
        <div className="flex gap-2">
          <FlowNode color="purple">Support</FlowNode>
          <FlowNode color="purple">Caller</FlowNode>
        </div>
      </div>
      <div className="flex flex-col items-center gap-1">
        <span className="text-lcd-teal/60 text-sm flow-arrow">⇄</span>
        <span className="text-[7px] text-muted-foreground">audio</span>
      </div>
      <div className="flex flex-col items-center gap-1 p-2 border border-orange-400/30 rounded-lg bg-orange-400/5">
        <div className="text-[8px] text-muted-foreground">LiveKit</div>
        <FlowNode color="orange">Room</FlowNode>
      </div>
    </div>
  );
}

function StateMachineDiagram() {
  const states = [
    { name: "Idle", trigger: "" },
    { name: "Listening", trigger: "VAD end" },
    { name: "Processing", trigger: "TTS ready" },
    { name: "Speaking", trigger: "done" },
  ];
  return (
    <div className="flex items-center justify-center gap-2 flex-wrap">
      {states.map((state, i) => (
        <div key={i} className="flex items-center gap-1">
          <div className="flex flex-col items-center">
            <div className={`px-2 py-1 rounded border ${i === 0 ? "border-lcd-teal bg-lcd-teal/20" : "border-white/20 bg-white/5"}`}>
              <span className="text-[9px] font-semibold">{state.name}</span>
            </div>
            {state.trigger && <span className="text-[6px] text-muted-foreground mt-0.5">{state.trigger}</span>}
          </div>
          {i < states.length - 1 && <Arrow />}
        </div>
      ))}
    </div>
  );
}

function CorrectionChainDiagram() {
  return (
    <div className="flex items-center justify-center gap-2 flex-wrap">
      <FlowNode color="blue">Raw STT</FlowNode>
      <Arrow />
      <FlowNode>Few-Shot</FlowNode>
      <Arrow />
      <div className="flex flex-col items-center gap-1">
        <FlowNode color="purple">Gemini</FlowNode>
        <span className="text-[7px] text-muted-foreground">↓ fail</span>
        <FlowNode color="orange">GPT-4o</FlowNode>
        <span className="text-[7px] text-muted-foreground">↓ fail</span>
        <FlowNode color="blue">Groq</FlowNode>
      </div>
      <Arrow />
      <FlowNode>Corrected</FlowNode>
    </div>
  );
}

function WarmupFlowDiagram() {
  return (
    <div className="flex items-center justify-center gap-2 flex-wrap">
      <FlowNode color="blue">Startup</FlowNode>
      <Arrow />
      <FlowNode color="purple">Pre-warm</FlowNode>
      <Arrow />
      <div className="flex flex-col items-center">
        <FlowNode color="orange">Keepalive</FlowNode>
        <span className="text-[7px] text-muted-foreground">↻ 3min</span>
      </div>
      <Arrow />
      <FlowNode>Hot GPU</FlowNode>
      <Arrow />
      <FlowNode color="teal">200ms TTS</FlowNode>
    </div>
  );
}

export default function PitchPage() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);

  const goToSlide = useCallback((index: number) => {
    if (index >= 0 && index < 13 && !isAnimating) {
      setIsAnimating(true);
      setCurrentSlide(index);
      setTimeout(() => setIsAnimating(false), 300);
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
  const handleTouchStart = (e: React.TouchEvent) => { touchStartRef.current = e.touches[0].clientY; };
  const handleTouchEnd = (e: React.TouchEvent) => {
    const diff = touchStartRef.current - e.changedTouches[0].clientY;
    if (Math.abs(diff) > 50) diff > 0 ? nextSlide() : prevSlide();
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // SLIDES - All centered, compact content
  // ═══════════════════════════════════════════════════════════════════════════

  const slides = [
    // SLIDE 1: Title
    <div key="title" className="h-full flex flex-col items-center justify-center relative overflow-hidden">
      {/* Animated background blobs */}
      <div className="absolute inset-0 animate-aurora" />
      <div className="blob blob-1" />
      <div className="blob blob-2" />
      <div className="blob blob-3" />

      <div className="relative z-10 flex flex-col items-center">
        <div className="glass-bezel !p-2 mb-6 animate-pulse-glow">
          <div className="lcd-panel !px-16 !py-5">
            <h1 className="text-5xl md:text-6xl font-black tracking-tight text-lcd-ink">VOILA</h1>
            <div className="mt-1 text-sm font-mono text-lcd-ink/80 tracking-widest">AI AGENT TESTING</div>
          </div>
        </div>
        <h2 className="text-xl md:text-2xl font-semibold text-foreground mb-3 text-center animate-slide-up stagger-1">
          Automated Voice AI Testing at Scale
        </h2>
        <p className="text-sm text-muted-foreground mb-6 text-center max-w-lg animate-slide-up stagger-2">
          AI-generated scenarios, human-like caller agents, and bulk test execution<br/>
          Stress-test your voice AI before real users do
        </p>
        <div className="flex items-center gap-4 mb-6 animate-slide-up stagger-3">
          <span className="text-xs text-muted-foreground">Powered by</span>
          <img src="/logos/freya-logo.png" alt="Freya" className="h-6 w-auto rounded opacity-80 hover:opacity-100 transition-opacity" />
          <img src="/logos/fal-logo.png" alt="fal.ai" className="h-6 w-auto rounded opacity-80 hover:opacity-100 transition-opacity" />
          <img src="/logos/komunite-logo.jpeg" alt="Komünite" className="h-6 w-auto rounded opacity-80 hover:opacity-100 transition-opacity" />
        </div>
        <div className="lcd-badge px-4 py-1.5 animate-slide-up stagger-4">
          <span className="led led-teal led-pulse" />
          <span className="text-xs">Voice AI Hackathon 2026</span>
        </div>
      </div>
    </div>,

    // SLIDE 2: Problem
    <div key="problem" className="h-full flex flex-col justify-center px-12 md:px-20 relative overflow-hidden">
      <div className="absolute inset-0 animate-aurora opacity-30" />

      <div className="relative z-10">
        <h2 className="text-2xl font-bold mb-8 animate-slide-up">The Voice AI Testing Problem</h2>

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <div className="glass-card p-6 border-l-4 border-destructive animate-slide-up stagger-1">
            <h3 className="text-base font-bold text-white mb-4">Turn Overlap Chaos</h3>
            <div className="font-mono text-sm bg-black/50 p-4 rounded-lg space-y-2 mb-4">
              <div><span className="text-lcd-teal font-bold">AGENT:</span> <span className="text-white">&quot;Merhaba, size nasıl—&quot;</span></div>
              <div className="text-destructive text-xs pl-4 flex items-center gap-1"><Zap className="w-3 h-3" /> VAD triggers @ 300ms gap</div>
              <div className="flex items-center gap-1"><span className="text-yellow-400 font-bold">CALLER:</span> <span className="text-white">&quot;Interrupts!&quot;</span> <XCircle className="w-4 h-4 text-destructive" /></div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-destructive">15-20%</span>
              <span className="text-sm text-white/70">overlap rate (industry avg)</span>
            </div>
          </div>

          <div className="glass-card p-6 border-l-4 border-orange-500 animate-slide-up stagger-2">
            <h3 className="text-base font-bold text-white mb-4">Manual Testing Nightmare</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-sm text-white">Hours spent per scenario</span>
                <span className="text-xl font-black text-orange-400">4-6 hrs</span>
              </div>
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-sm text-white">Control over conversations</span>
                <span className="text-xl font-black text-orange-400">None</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-white">Max tests per day</span>
                <span className="text-xl font-black text-orange-400">~10</span>
              </div>
            </div>
          </div>
        </div>

        <div className="glass-bezel p-5 animate-slide-up stagger-3">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { icon: DollarSign, label: "Bad voice AI = churn", value: "$$$", color: "text-red-400" },
              { icon: Wrench, label: "No automated tools", value: "Gap", color: "text-orange-400" },
              { icon: TrendingUp, label: "Manual QA limit", value: "~10/day", color: "text-yellow-400" },
              { icon: Target, label: "Objective metrics", value: "None", color: "text-purple-400" },
            ].map((x, i) => (
              <div key={i} className="text-center">
                <x.icon className={`w-6 h-6 mx-auto mb-2 ${x.color}`} />
                <div className="text-lg font-bold text-white">{x.value}</div>
                <div className="text-xs text-white/60">{x.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>,

    // SLIDE 3: Solution
    <div key="solution" className="h-full flex flex-col justify-center px-12 md:px-20 relative overflow-hidden">
      <div className="absolute inset-0 animate-aurora opacity-30" />
      <div className="blob blob-1" style={{ opacity: 0.3 }} />

      <div className="relative z-10">
        <h2 className="text-2xl font-bold mb-2 animate-slide-up">The Voila Solution</h2>
        <p className="text-sm text-muted-foreground mb-8 animate-slide-up stagger-1">Automated voice AI testing that replaces manual QA</p>

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <div className="space-y-4 animate-slide-up stagger-2">
            <div className="glass-card p-5 border-l-4 border-lcd-teal">
              <div className="flex items-center gap-3 mb-2">
                <Target className="w-6 h-6 text-lcd-teal" />
                <h3 className="text-base font-bold text-white">Auto-Generate Scenarios</h3>
              </div>
              <p className="text-sm text-white/70">AI creates diverse test scenarios — edge cases, angry customers, complex queries — no manual scripting</p>
            </div>

            <div className="glass-card p-5 border-l-4 border-purple-500">
              <div className="flex items-center gap-3 mb-2">
                <Rocket className="w-6 h-6 text-purple-400" />
                <h3 className="text-base font-bold text-white">Bulk Parallel Runs</h3>
              </div>
              <p className="text-sm text-white/70">Run any agent × scenario combination in parallel — 100 tests in minutes, not days</p>
            </div>
          </div>

          <div className="space-y-4 animate-slide-up stagger-3">
            <div className="glass-card p-5 border-l-4 border-orange-500">
              <div className="flex items-center gap-3 mb-2">
                <Bot className="w-6 h-6 text-orange-400" />
                <h3 className="text-base font-bold text-white">Human-Like AI Callers</h3>
              </div>
              <p className="text-sm text-white/70">Realistic caller agents with &lt;1.7s response latency — indistinguishable from real users</p>
            </div>

            <div className="glass-card p-5 border-l-4 border-blue-500">
              <div className="flex items-center gap-3 mb-2">
                <BarChart3 className="w-6 h-6 text-blue-400" />
                <h3 className="text-base font-bold text-white">LLM Evaluation + Telemetry</h3>
              </div>
              <p className="text-sm text-white/70">Automated scoring, conversation analysis, voice telemetry, and egress — get your Voila Score</p>
            </div>
          </div>
        </div>

        <div className="glass-bezel p-5 animate-slide-up stagger-4">
          <div className="grid grid-cols-4 gap-6 text-center">
            {[
              { stat: "100×", label: "Test Coverage", sub: "vs manual" },
              { stat: "<1.7s", label: "Response Latency", sub: "human-like" },
              { stat: "∞", label: "Parallel Runs", sub: "scale infinitely" },
              { stat: "1", label: "Voila Score", sub: "objective metric" },
            ].map((x, i) => (
              <div key={i}>
                <div className="text-2xl font-black text-lcd-teal">{x.stat}</div>
                <div className="text-sm text-white font-medium">{x.label}</div>
                <div className="text-xs text-white/50">{x.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>,

    // SLIDE 4: Architecture
    <div key="arch" className="h-full flex flex-col justify-center px-12 md:px-20 relative overflow-hidden">
      <div className="absolute inset-0 animate-aurora opacity-20" />

      <div className="relative z-10">
        <h2 className="text-2xl font-bold mb-8 animate-slide-up">System Architecture</h2>

        <div className="glass-bezel p-6 mb-8 animate-scale-in stagger-1">
          <div className="flex items-center justify-between gap-4">
            {/* Orchestrator */}
            <div className="flex flex-col items-center gap-2 p-4 border border-lcd-teal/40 rounded-xl bg-lcd-teal/10 min-w-[140px]">
              <div className="text-xs text-lcd-teal font-medium">Orchestrator</div>
              <div className="text-lg font-bold text-white">Next.js</div>
              <div className="text-[10px] text-white/50">Session Manager</div>
            </div>

            <div className="flex flex-col items-center gap-1">
              <span className="text-lcd-teal text-xl">→</span>
              <span className="text-[10px] text-white/50">spawn</span>
            </div>

            {/* Agents */}
            <div className="flex flex-col items-center gap-3 p-4 border border-purple-500/40 rounded-xl bg-purple-500/10 min-w-[200px]">
              <div className="text-xs text-purple-400 font-medium">Python Agents</div>
              <div className="flex gap-4">
                <div className="text-center">
                  <div className="text-base font-bold text-white">Support</div>
                  <div className="text-[10px] text-white/50">Agent Under Test</div>
                </div>
                <div className="text-center">
                  <div className="text-base font-bold text-white">Caller</div>
                  <div className="text-[10px] text-white/50">AI Simulator</div>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center gap-1">
              <span className="text-lcd-teal text-xl">⇄</span>
              <span className="text-[10px] text-white/50">audio stream</span>
            </div>

            {/* LiveKit */}
            <div className="flex flex-col items-center gap-2 p-4 border border-orange-500/40 rounded-xl bg-orange-500/10 min-w-[140px]">
              <div className="text-xs text-orange-400 font-medium">LiveKit</div>
              <div className="text-lg font-bold text-white">Room</div>
              <div className="text-[10px] text-white/50">48kHz WebRTC</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6 animate-slide-up stagger-2">
          <div className="glass-card p-5 border-t-2 border-lcd-teal">
            <h3 className="text-sm font-bold text-white mb-2">Orchestrator</h3>
            <ul className="text-xs text-white/70 space-y-1">
              <li>• Session lifecycle management</li>
              <li>• Agent spawning & coordination</li>
              <li>• Telemetry collection</li>
              <li>• LLM evaluation triggers</li>
            </ul>
          </div>
          <div className="glass-card p-5 border-t-2 border-purple-500">
            <h3 className="text-sm font-bold text-white mb-2">Dual Agent System</h3>
            <ul className="text-xs text-white/70 space-y-1">
              <li>• Caller simulates real users</li>
              <li>• Support = your agent under test</li>
              <li>• Data channel turn signaling</li>
              <li>• Hybrid VAD + turn waiting</li>
            </ul>
          </div>
          <div className="glass-card p-5 border-t-2 border-orange-500">
            <h3 className="text-sm font-bold text-white mb-2">LiveKit Infrastructure</h3>
            <ul className="text-xs text-white/70 space-y-1">
              <li>• 48kHz audio streaming</li>
              <li>• Data channel messaging</li>
              <li>• Room-based isolation</li>
              <li>• Egress for voice analysis</li>
            </ul>
          </div>
        </div>
      </div>
    </div>,

    // SLIDE 5: How It Works
    <div key="how" className="h-full flex flex-col justify-center px-12 md:px-20 relative overflow-hidden">
      <div className="absolute inset-0 animate-aurora opacity-20" />

      <div className="relative z-10">
        <h2 className="text-2xl font-bold mb-8 animate-slide-up">How It Works</h2>

        {/* User Flow */}
        <div className="mb-8 animate-slide-up stagger-1">
          <div className="text-xs text-muted-foreground mb-3 uppercase tracking-wider">User Flow</div>
          <div className="flex items-center justify-between gap-4">
            {[
              { step: "1", title: "Select Agent", desc: "Choose your voice AI to test" },
              { step: "2", title: "Pick Scenarios", desc: "Auto-generate or select test cases" },
              { step: "3", title: "Run Tests", desc: "Execute in parallel (1 or 100+)" },
              { step: "4", title: "Get Results", desc: "Voila Score + telemetry" },
            ].map((x, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="glass-card p-4 text-center min-w-[140px]">
                  <div className="w-8 h-8 rounded-full bg-lcd-teal/20 mx-auto mb-2 flex items-center justify-center text-sm font-bold text-lcd-teal">{x.step}</div>
                  <div className="text-sm font-semibold text-white">{x.title}</div>
                  <div className="text-xs text-white/60">{x.desc}</div>
                </div>
                {i < 3 && <span className="text-lcd-teal text-xl">→</span>}
              </div>
            ))}
          </div>
        </div>

        {/* Technical Flow */}
        <div className="animate-slide-up stagger-2">
          <div className="text-xs text-muted-foreground mb-3 uppercase tracking-wider">Under The Hood (per test)</div>
          <div className="glass-bezel p-5">
            <div className="flex items-center justify-between gap-2">
              {[
                { title: "Create Room", time: "~50ms", desc: "LiveKit room init" },
                { title: "Spawn Support", time: "~200ms", desc: "Your agent connects" },
                { title: "Spawn Caller", time: "~200ms", desc: "AI caller connects" },
                { title: "Handshake", time: "~100ms", desc: "Turn sync ready" },
                { title: "Conversation", time: "Variable", desc: "Real-time voice test" },
                { title: "Evaluation", time: "~2s", desc: "LLM scoring" },
              ].map((x, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="text-center">
                    <div className="text-xs font-semibold text-white">{x.title}</div>
                    <div className="text-lg font-bold text-lcd-teal">{x.time}</div>
                    <div className="text-[10px] text-white/50">{x.desc}</div>
                  </div>
                  {i < 5 && <span className="text-white/30">→</span>}
                </div>
              ))}
            </div>
            <div className="mt-4 pt-4 border-t border-white/10 flex justify-between items-center">
              <span className="text-xs text-white/60">Total session setup time</span>
              <span className="text-xl font-bold text-lcd-teal">~550ms</span>
            </div>
          </div>
        </div>
      </div>
    </div>,

    // SLIDE 6: Voice Tech (Pipeline + Turn-Taking)
    <div key="voicetech" className="h-full flex flex-col justify-center px-12 md:px-20 relative overflow-hidden">
      <div className="absolute inset-0 animate-aurora opacity-20" />

      <div className="relative z-10">
        <h2 className="text-2xl font-bold mb-8 animate-slide-up">Voice Technology</h2>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Pipeline */}
          <div className="animate-slide-up stagger-1">
            <div className="text-xs text-muted-foreground mb-4 uppercase tracking-wider">Caller Agent Pipeline</div>
            <div className="glass-bezel p-5">
              <div className="space-y-3">
                {[
                  { l: "VAD", c: "bg-slate-500", t: "Silero", ms: "~50ms" },
                  { l: "STT", c: "bg-blue-500", t: "Freya Whisper-TRT", ms: "~300ms" },
                  { l: "Correction", c: "bg-purple-500", t: "Gemini → GPT-4o → Groq", ms: "~150ms" },
                  { l: "LLM", c: "bg-orange-500", t: "OpenAI GPT-4o-mini", ms: "~800ms" },
                  { l: "TTS", c: "bg-lcd-teal", t: "Freya Streaming", ms: "~400ms" },
                ].map((x, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded ${x.c}`} />
                    <div className="w-24 text-sm font-medium text-white">{x.l}</div>
                    <div className="flex-1 text-xs text-white/60">{x.t}</div>
                    <div className="text-sm font-bold text-white">{x.ms}</div>
                  </div>
                ))}
              </div>
              <div className="flex justify-between mt-5 pt-4 border-t border-white/10">
                <span className="text-sm text-white/60">Total response time</span>
                <span className="text-2xl font-black text-lcd-teal">&lt;1.7s</span>
              </div>
            </div>
          </div>

          {/* Turn-Taking */}
          <div className="animate-slide-up stagger-2">
            <div className="text-xs text-muted-foreground mb-4 uppercase tracking-wider">3-Layer Turn-Taking</div>
            <div className="glass-bezel p-5">
              {/* Visual state flow */}
              <div className="flex items-center justify-between mb-5">
                {["IDLE", "LISTENING", "PROCESSING", "SPEAKING"].map((state, i) => (
                  <div key={i} className="flex items-center">
                    <div className={`px-3 py-1.5 rounded text-xs font-medium ${i === 0 ? "bg-lcd-teal/30 text-lcd-teal border border-lcd-teal/50" : "bg-white/10 text-white/70"}`}>
                      {state}
                    </div>
                    {i < 3 && <span className="text-white/30 mx-2">→</span>}
                  </div>
                ))}
              </div>

              {/* Layers */}
              <div className="grid grid-cols-3 gap-3 mb-5">
                <div className="bg-white/5 rounded-lg p-3 text-center border border-white/10">
                  <div className="text-lg font-bold text-white mb-1">Signal</div>
                  <div className="text-[10px] text-white/50 font-mono">TURN_DONE</div>
                </div>
                <div className="bg-white/5 rounded-lg p-3 text-center border border-white/10">
                  <div className="text-lg font-bold text-white mb-1">Wait</div>
                  <div className="text-[10px] text-white/50">200ms buffer</div>
                </div>
                <div className="bg-white/5 rounded-lg p-3 text-center border border-white/10">
                  <div className="text-lg font-bold text-white mb-1">Gate</div>
                  <div className="text-[10px] text-white/50">State check</div>
                </div>
              </div>

              {/* 0% highlight */}
              <div className="relative bg-gradient-to-r from-lcd-teal/20 to-lcd-teal/5 rounded-lg p-4 border border-lcd-teal/40">
                <div className="absolute -top-2 -right-2 w-4 h-4 bg-lcd-teal rounded-full animate-pulse" />
                <div className="flex items-center justify-between">
                  <span className="text-sm text-white">Caller Agent Overlap Rate</span>
                  <span className="text-4xl font-black text-lcd-teal">0%</span>
                </div>
                <div className="text-xs text-white/50 mt-1">Industry average: 15-20%</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,

    // SLIDE 7: Technical Optimizations
    <div key="optimizations" className="h-full flex flex-col justify-center px-12 md:px-20 relative overflow-hidden">
      <div className="absolute inset-0 animate-aurora opacity-20" />

      <div className="relative z-10">
        <h2 className="text-2xl font-bold mb-8 animate-slide-up">Technical Optimizations</h2>

        <div className="grid md:grid-cols-2 gap-8">
          {/* STT Correction */}
          <div className="animate-slide-up stagger-1">
            <div className="text-xs text-muted-foreground mb-4 uppercase tracking-wider">Few-Shot STT Correction</div>
            <div className="glass-bezel p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="text-center">
                  <div className="text-sm text-white/60 mb-1">Before</div>
                  <div className="text-3xl font-black text-destructive">60%</div>
                </div>
                <div className="text-2xl text-white/30">→</div>
                <div className="text-center">
                  <div className="text-sm text-white/60 mb-1">After</div>
                  <div className="text-3xl font-black text-lcd-teal">95%</div>
                </div>
              </div>
              <div className="text-xs text-white/60 mb-3">Provider fallback chain:</div>
              <div className="flex items-center justify-between gap-2">
                {[
                  { name: "Gemini", time: "~150ms" },
                  { name: "GPT-4o", time: "~200ms" },
                  { name: "Groq", time: "~100ms" },
                ].map((p, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <div className="bg-white/10 rounded px-3 py-2 text-center flex-1">
                      <div className="text-sm font-medium text-white">{p.name}</div>
                      <div className="text-xs text-white/50">{p.time}</div>
                    </div>
                    {i < 2 && <span className="text-white/30">→</span>}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* TTS Pre-Warming */}
          <div className="animate-slide-up stagger-2">
            <div className="text-xs text-muted-foreground mb-4 uppercase tracking-wider">TTS Pre-Warming + Keepalive</div>
            <div className="glass-bezel p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="text-center">
                  <div className="text-sm text-white/60 mb-1">Cold GPU</div>
                  <div className="text-3xl font-black text-destructive">6.8s</div>
                </div>
                <div className="text-2xl text-white/30">→</div>
                <div className="text-center">
                  <div className="text-sm text-white/60 mb-1">Pre-warmed</div>
                  <div className="text-3xl font-black text-lcd-teal">200ms</div>
                </div>
              </div>
              <div className="text-xs text-white/60 mb-3">Background keepalive thread:</div>
              <div className="flex items-center justify-between gap-2">
                <div className="bg-white/10 rounded px-3 py-2 text-center flex-1">
                  <div className="text-sm font-medium text-white">Startup</div>
                  <div className="text-xs text-white/50">Pre-warm GPU</div>
                </div>
                <span className="text-white/30">→</span>
                <div className="bg-white/10 rounded px-3 py-2 text-center flex-1">
                  <div className="text-sm font-medium text-white">Every 3min</div>
                  <div className="text-xs text-white/50">Ping keepalive</div>
                </div>
                <span className="text-white/30">→</span>
                <div className="bg-lcd-teal/20 border border-lcd-teal/40 rounded px-3 py-2 text-center flex-1">
                  <div className="text-sm font-medium text-lcd-teal">Hot GPU</div>
                  <div className="text-xs text-white/50">Always ready</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom summary */}
        <div className="grid grid-cols-3 gap-6 mt-8 animate-slide-up stagger-3">
          {[
            { label: "STT Accuracy Boost", value: "+35%", sub: "60% → 95%" },
            { label: "TTS Speedup", value: "34×", sub: "6.8s → 200ms" },
            { label: "Total Latency", value: "<1.7s", sub: "human-like" },
          ].map((x, i) => (
            <div key={i} className="glass-card p-4 text-center">
              <div className="text-3xl font-black text-lcd-teal mb-1">{x.value}</div>
              <div className="text-sm text-white font-medium">{x.label}</div>
              <div className="text-xs text-white/50">{x.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </div>,

    // SLIDE 8: Product Demo
    <div key="demo" className="h-full flex flex-col px-12 md:px-20 py-8 relative overflow-hidden">
      <div className="absolute inset-0 animate-aurora opacity-20" />

      <div className="relative z-10 flex flex-col h-full">
        <div className="mb-4">
          <h2 className="text-2xl font-bold animate-slide-up">Voila Dashboard</h2>
          <p className="text-sm text-muted-foreground animate-slide-up stagger-1">Real-time test monitoring, telemetry, and evaluation</p>
        </div>

        <div className="flex-1 min-h-0 flex items-center justify-center animate-scale-in stagger-2">
          <div className="glass-bezel !p-4 rounded-xl max-h-[70vh]">
            <img
              src="/images/screenshot.png"
              alt="Voila Dashboard"
              className="max-h-[65vh] w-auto object-contain rounded-lg"
            />
          </div>
        </div>
      </div>
    </div>,

    // SLIDE 9: Market
    <div key="market" className="h-full flex flex-col justify-center px-12 md:px-20 relative overflow-hidden">
      <div className="absolute inset-0 animate-aurora opacity-20" />

      <div className="relative z-10">
        <h2 className="text-2xl font-bold mb-2 animate-slide-up">Market Opportunity</h2>
        <p className="text-sm text-muted-foreground mb-8 animate-slide-up stagger-1">Voice AI testing is an underserved, growing market</p>

        {/* Market Size - Top */}
        <div className="mb-8 animate-slide-up stagger-2">
          <div className="text-xs text-muted-foreground mb-4 uppercase tracking-wider">Market Size</div>
          <div className="glass-bezel p-6">
            <div className="flex gap-8">
              {/* Stats - Stacked on left */}
              <div className="w-48 flex flex-col justify-between py-2">
                {[
                  { v: "$4.5B", l: "TAM", sub: "Voice AI Market" },
                  { v: "22%", l: "CAGR", sub: "2024-2030" },
                  { v: "$500M", l: "SAM", sub: "Testing Segment" },
                ].map((x, i) => (
                  <div key={i} className="border-l-2 border-lcd-teal/50 pl-4">
                    <div className="text-2xl font-black text-lcd-teal">{x.v}</div>
                    <div className="text-xs text-white font-medium">{x.l}</div>
                    <div className="text-[10px] text-white/50">{x.sub}</div>
                  </div>
                ))}
              </div>

              {/* Growth Chart - Main focus */}
              <div className="flex-1 flex flex-col">
                <div className="text-xs text-white/50 mb-3">Voice AI Market Projected Growth</div>
                <div className="flex-1 flex items-end gap-3 min-h-[160px]">
                  {[
                    { y: "2024", h: 40, v: "$1.8B" },
                    { y: "2025", h: 56, v: "$2.2B" },
                    { y: "2026", h: 80, v: "$2.7B" },
                    { y: "2027", h: 104, v: "$3.3B" },
                    { y: "2028", h: 128, v: "$4.0B" },
                    { y: "2030", h: 160, v: "$4.5B" },
                  ].map((bar, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1">
                      <div className="text-xs text-lcd-teal font-bold">{bar.v}</div>
                      <div
                        className="w-full bg-gradient-to-t from-lcd-teal/40 to-lcd-teal rounded-t transition-all hover:from-lcd-teal/60 hover:to-lcd-teal"
                        style={{ height: `${bar.h}px` }}
                      />
                      <div className="text-xs text-white/50 font-medium">{bar.y}</div>
                    </div>
                  ))}
                </div>
                <div className="text-[9px] text-white/30 mt-3 pt-3 border-t border-white/10">
                  Sources: Grand View Research, MarketsandMarkets, Gartner Voice AI Reports 2024
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Target Segments - Bottom */}
        <div className="animate-slide-up stagger-3">
          <div className="text-xs text-muted-foreground mb-4 uppercase tracking-wider">Target Segments</div>
          <div className="grid grid-cols-2 gap-6">
            <div className="glass-card p-5 border-l-4 border-lcd-teal">
              <div className="flex items-center gap-3 mb-3">
                <Building2 className="w-6 h-6 text-lcd-teal" />
                <h3 className="text-base font-bold text-white">Call Centers</h3>
              </div>
              <ul className="text-sm text-white/70 space-y-2">
                <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-lcd-teal" />Turkcell, Vodafone, Türk Telekom</li>
                <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-lcd-teal" />Garanti BBVA, İşbank, Akbank</li>
                <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-lcd-teal" />THY, Pegasus, Trendyol</li>
              </ul>
            </div>
            <div className="glass-card p-5 border-l-4 border-purple-500">
              <div className="flex items-center gap-3 mb-3">
                <Wrench className="w-6 h-6 text-purple-400" />
                <h3 className="text-base font-bold text-white">Voice AI Vendors</h3>
              </div>
              <ul className="text-sm text-white/70 space-y-2">
                <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-purple-400" /><span className="text-amber-400 font-semibold">Freya,</span> Vapi, Bland, Retell</li>
                <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-purple-400" />Voiceflow, Rasa, Cognigy</li>
                <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-purple-400" />In-house voice AI teams</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>,

    // SLIDE 10: Why Voila Wins (maps to judging criteria)
    <div key="why" className="h-full flex flex-col justify-center px-12 md:px-20 relative overflow-hidden">
      <div className="absolute inset-0 animate-aurora opacity-20" />

      <div className="relative z-10">
        <h2 className="text-2xl font-bold mb-2 animate-slide-up">Why Voila Wins</h2>
        <p className="text-sm text-muted-foreground mb-8 animate-slide-up stagger-1">Mapped to hackathon judging criteria</p>

        <div className="grid grid-cols-4 gap-6 animate-slide-up stagger-2">
          {[
            {
              t: "Technical Implementation",
              w: "35%",
              color: "border-lcd-teal",
              icon: Cpu,
              items: [
                "<1.7s response latency",
                "3-layer hybrid turn-taking",
                "Per-turn telemetry & tracing",
                "Freya STT + TTS integration"
              ]
            },
            {
              t: "Innovation",
              w: "25%",
              color: "border-purple-500",
              icon: Lightbulb,
              items: [
                "Double-agent architecture",
                "Few-shot STT correction",
                "LLM-as-Judge evaluation",
                "TTS pre-warming system"
              ]
            },
            {
              t: "User Experience",
              w: "20%",
              color: "border-orange-500",
              icon: Mic,
              items: [
                "0% caller overlap rate",
                "Native Turkish voices",
                "95% STT accuracy",
                "Natural conversation flow"
              ]
            },
            {
              t: "Commercialization",
              w: "20%",
              color: "border-blue-500",
              icon: TrendingUp,
              items: [
                "Clear target segments",
                "SaaS-ready platform",
                "$500M+ addressable market",
                "B2B enterprise focus"
              ]
            },
          ].map((x, i) => (
            <div key={i} className={`glass-card p-5 border-l-4 ${x.color}`}>
              <div className="flex items-center gap-3 mb-4">
                <x.icon className="w-5 h-5 text-white/70" />
                <div>
                  <div className="text-sm font-bold text-white">{x.t}</div>
                  <div className="text-lg font-black text-lcd-teal">{x.w}</div>
                </div>
              </div>
              <ul className="text-sm space-y-2">
                {x.items.map((it, j) => (
                  <li key={j} className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-lcd-teal flex-shrink-0" />
                    <span className="text-white/70">{it}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>,

    // SLIDE 11: Team
    <div key="team" className="h-full flex flex-col justify-center px-12 md:px-20 relative overflow-hidden">
      <div className="absolute inset-0 animate-aurora opacity-30" />
      <div className="blob blob-1" style={{ opacity: 0.2 }} />
      <div className="blob blob-2" style={{ opacity: 0.2 }} />

      <div className="relative z-10">
        <div className="text-center mb-12 animate-slide-up">
          <h2 className="text-2xl font-bold mb-2">REO-3 Team</h2>
          <p className="text-sm text-muted-foreground">Building the future of voice AI testing</p>
        </div>

        <div className="flex justify-center gap-12 animate-slide-up stagger-2">
          {[
            { name: "Rana Pay Çenesiz", img: "/images/ranapaycenesiz.jpeg" },
            { name: "Emre Arslan", img: "/images/emrearslan.jpeg" },
            { name: "Oğuzhan Şimşek", img: "/images/oguzhansimsek.jpeg" },
          ].map((member, i) => (
            <div key={i} className="text-center group">
              <div className="relative mb-4">
                <div className="w-32 h-32 rounded-full overflow-hidden border-2 border-lcd-teal/30 group-hover:border-lcd-teal transition-colors duration-300 animate-float" style={{ animationDelay: `${i * 0.3}s` }}>
                  <img
                    src={member.img}
                    alt={member.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-lcd-teal rounded-full flex items-center justify-center">
                  <Check className="w-4 h-4 text-black" />
                </div>
              </div>
              <div className="text-lg font-semibold text-white">{member.name}</div>
            </div>
          ))}
        </div>
      </div>
    </div>,

    // SLIDE 12: CTA
    <div key="cta" className="h-full flex flex-col justify-center px-12 md:px-20 relative overflow-hidden">
      <div className="absolute inset-0 animate-aurora opacity-40" />
      <div className="blob blob-1" />
      <div className="blob blob-2" />
      <div className="blob blob-3" />

      <div className="relative z-10 flex flex-col items-center">
        {/* Logo */}
        <div className="glass-bezel !p-2 mb-8 animate-pulse-glow">
          <div className="lcd-panel !px-16 !py-6">
            <h1 className="text-5xl md:text-6xl font-black tracking-tight text-lcd-ink">VOILA</h1>
            <div className="text-sm font-mono text-lcd-ink/80 tracking-widest mt-1">AI AGENT TESTING</div>
          </div>
        </div>

        {/* Metrics */}
        <div className="flex gap-12 mb-8 animate-slide-up stagger-1">
          {[
            { v: "<1.7s", l: "Response Latency" },
            { v: "0%", l: "Caller Overlap" },
            { v: "95%", l: "STT Accuracy" },
          ].map((x, i) => (
            <div key={i} className="text-center">
              <div className="text-3xl font-black text-lcd-teal">{x.v}</div>
              <div className="text-sm text-white/60">{x.l}</div>
            </div>
          ))}
        </div>

        {/* CTA Button */}
        <div className="relative animate-slide-up stagger-2 mb-14">
          <div className="absolute -inset-3 bg-lcd-teal/30 blur-2xl rounded-2xl" />
          <div className="hw-btn-wrap relative">
            <a
              href="https://voila-nextjs.fly.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="hw-btn px-12 py-5"
            >
              <span className="led led-active led-pulse w-3 h-3 mr-4" />
              <span className="text-xl font-black tracking-tight">TRY VOILA</span>
            </a>
          </div>
        </div>

        {/* Sponsor Logos */}
        <div className="flex items-center gap-6 animate-slide-up stagger-3">
          <span className="text-xs text-muted-foreground">Powered by</span>
          <img src="/logos/freya-logo.png" alt="Freya" className="h-8 w-auto rounded opacity-80 hover:opacity-100 transition-opacity" />
          <img src="/logos/fal-logo.png" alt="fal.ai" className="h-8 w-auto rounded opacity-80 hover:opacity-100 transition-opacity" />
          <img src="/logos/komunite-logo.jpeg" alt="Komünite" className="h-8 w-auto rounded opacity-80 hover:opacity-100 transition-opacity" />
        </div>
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
      <div className="fixed top-0 left-0 right-0 h-0.5 bg-surface-1 z-50">
        <div className="h-full bg-lcd-teal transition-all duration-300" style={{ width: `${((currentSlide + 1) / slides.length) * 100}%` }} />
      </div>

      {/* Slide Counter */}
      <div className="fixed top-3 right-3 z-50">
        <div className="lcd-badge text-[10px] px-2 py-1">{currentSlide + 1}/{slides.length}</div>
      </div>

      {/* Nav Dots */}
      <nav className="fixed right-3 top-1/2 -translate-y-1/2 z-50 hidden md:flex flex-col gap-1.5">
        {slides.map((_, i) => (
          <button
            key={i}
            onClick={() => goToSlide(i)}
            className={`w-1.5 h-1.5 rounded-full transition-all ${i === currentSlide ? "bg-lcd-teal scale-125" : "bg-white/20 hover:bg-white/40"}`}
          />
        ))}
      </nav>

      {/* Slides */}
      <div className="h-full w-full relative">
        {slides.map((slide, i) => (
          <div
            key={i}
            className={`absolute inset-0 transition-all duration-200 ease-out ${
              i === currentSlide ? "opacity-100" : i < currentSlide ? "opacity-0 -translate-y-4 pointer-events-none" : "opacity-0 translate-y-4 pointer-events-none"
            }`}
          >
            {slide}
          </div>
        ))}
      </div>

      {/* Nav Arrows */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex gap-2">
        <button onClick={prevSlide} disabled={currentSlide === 0} className="hw-btn px-3 py-1 text-xs disabled:opacity-30">←</button>
        <button onClick={nextSlide} disabled={currentSlide === slides.length - 1} className="hw-btn px-3 py-1 text-xs disabled:opacity-30">→</button>
      </div>

      {/* Keyboard hint */}
      <div className="fixed bottom-3 left-3 z-50 text-[9px] text-muted-foreground hidden md:block">← → arrows</div>
    </div>
  );
}

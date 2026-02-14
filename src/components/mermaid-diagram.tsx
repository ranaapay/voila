"use client";

import { useEffect, useRef, useState } from "react";
import mermaid from "mermaid";

interface MermaidDiagramProps {
  chart: string;
  className?: string;
}

// Initialize mermaid with dark theme
mermaid.initialize({
  startOnLoad: false,
  theme: "dark",
  themeVariables: {
    primaryColor: "#00ffcc",
    primaryTextColor: "#fff",
    primaryBorderColor: "#00ffcc",
    lineColor: "#00ffcc",
    secondaryColor: "#1a1a2e",
    tertiaryColor: "#16213e",
    background: "#0a0f1c",
    mainBkg: "#1a1a2e",
    secondBkg: "#16213e",
    nodeBorder: "#00ffcc",
    clusterBkg: "#16213e",
    clusterBorder: "#00ffcc",
    titleColor: "#fff",
    edgeLabelBackground: "#1a1a2e",
    actorBkg: "#1a1a2e",
    actorBorder: "#00ffcc",
    actorTextColor: "#fff",
    actorLineColor: "#00ffcc",
    signalColor: "#00ffcc",
    signalTextColor: "#fff",
    labelBoxBkgColor: "#1a1a2e",
    labelBoxBorderColor: "#00ffcc",
    labelTextColor: "#fff",
    loopTextColor: "#00ffcc",
    noteBkgColor: "#16213e",
    noteBorderColor: "#00ffcc",
    noteTextColor: "#fff",
    activationBkgColor: "#00ffcc",
    activationBorderColor: "#00ffcc",
    sequenceNumberColor: "#000",
  },
  flowchart: {
    htmlLabels: true,
    curve: "basis",
    padding: 15,
  },
  sequence: {
    diagramMarginX: 10,
    diagramMarginY: 10,
    actorMargin: 50,
    width: 150,
    height: 65,
    boxMargin: 10,
    boxTextMargin: 5,
    noteMargin: 10,
    messageMargin: 35,
    mirrorActors: false,
    useMaxWidth: true,
  },
});

export function MermaidDiagram({ chart, className = "" }: MermaidDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const renderChart = async () => {
      if (!containerRef.current) return;

      try {
        // Generate unique ID for this diagram
        const id = `mermaid-${Math.random().toString(36).slice(2, 11)}`;
        const { svg } = await mermaid.render(id, chart);
        setSvg(svg);
        setError(null);
      } catch (err) {
        console.error("Mermaid render error:", err);
        setError(err instanceof Error ? err.message : "Failed to render diagram");
      }
    };

    renderChart();
  }, [chart]);

  if (error) {
    return (
      <div className={`bg-red-500/10 border border-red-500/30 rounded-lg p-4 ${className}`}>
        <p className="text-red-400 text-sm">Diagram Error: {error}</p>
        <pre className="text-xs text-muted-foreground mt-2 overflow-auto">{chart}</pre>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`mermaid-container overflow-auto ${className}`}
      dangerouslySetInnerHTML={{ __html: svg }}
      style={{
        minHeight: "100px",
      }}
    />
  );
}

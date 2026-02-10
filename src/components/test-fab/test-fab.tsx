"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  FlaskConical,
  Wand2,
  Database,
  Rocket,
  Sparkles,
  Trash2,
  X,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { autoFillCurrentForm } from "./auto-fill";

const modelGroups = [
  {
    label: "Groq",
    models: [
      { id: "llama-3.3-70b-versatile", name: "Llama 3.3 70B" },
      { id: "llama-3.1-8b-instant", name: "Llama 3.1 8B" },
      { id: "gemma2-9b-it", name: "Gemma 2 9B" },
    ],
  },
  {
    label: "Google",
    models: [
      { id: "gemini-2.0-flash", name: "Gemini 2.0 Flash" },
      { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro" },
    ],
  },
  {
    label: "OpenAI",
    models: [
      { id: "gpt-4o", name: "GPT-4o" },
      { id: "gpt-4o-mini", name: "GPT-4o Mini" },
    ],
  },
];

type PendingAction = "seed" | "pipeline";

export function TestFAB() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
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

  function handleAutoFill() {
    const result = autoFillCurrentForm(pathname);
    if (result.filled) {
      toast.success(result.message);
    } else {
      toast.error(result.message);
    }
    setOpen(false);
  }

  function promptModelThen(action: PendingAction) {
    setOpen(false);
    setPendingAction(action);
    setModelPickerOpen(true);
  }

  const handleModelSelected = useCallback(async (modelId: string) => {
    setModelPickerOpen(false);
    const action = pendingAction;
    setPendingAction(null);

    if (action === "seed") {
      setLoading("seed");
      try {
        const res = await fetch("/api/test/seed", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model: modelId }),
        });
        if (!res.ok) throw new Error("Seed failed");
        const data = await res.json();
        toast.success(`Created 1 agent (${modelId}) and ${data.scenarioIds.length} scenarios`);
        router.refresh();
      } catch {
        toast.error("Failed to seed data");
      } finally {
        setLoading(null);
      }
    } else if (action === "pipeline") {
      setLoading("pipeline");
      try {
        const res = await fetch("/api/test/seed-pipeline", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model: modelId }),
        });
        if (!res.ok) throw new Error("Pipeline seed failed");
        const data = await res.json();
        toast.success("Pipeline started — redirecting to run...");
        router.push(`/runs/${data.runId}`);
      } catch {
        toast.error("Failed to seed pipeline");
      } finally {
        setLoading(null);
      }
    }
  }, [pendingAction, router]);

  async function handleDemo() {
    if (
      !window.confirm(
        "This will reset all data and populate with demo content. Continue?"
      )
    ) {
      return;
    }
    setLoading("demo");
    try {
      const res = await fetch("/api/test/demo", { method: "POST" });
      if (!res.ok) throw new Error("Demo failed");
      toast.success("Demo mode activated");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Failed to activate demo mode");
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
      onClick: () => promptModelThen("seed"),
    },
    {
      id: "pipeline",
      label: "Seed & run pipeline",
      icon: Rocket,
      onClick: () => promptModelThen("pipeline"),
    },
    {
      id: "demo",
      label: "Demo mode",
      icon: Sparkles,
      onClick: handleDemo,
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
    <>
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

      <Dialog open={modelPickerOpen} onOpenChange={setModelPickerOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Choose a model</DialogTitle>
            <DialogDescription>
              Select which model the test agent should use.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-2">
            {modelGroups.map((group) => (
              <div key={group.label}>
                <p className="text-xs font-medium text-muted-foreground mb-2">{group.label}</p>
                <div className="flex flex-col gap-1">
                  {group.models.map((model) => (
                    <button
                      key={model.id}
                      onClick={() => handleModelSelected(model.id)}
                      className="flex items-center justify-between rounded-md px-3 py-2 text-sm hover:bg-accent hover:text-accent-foreground transition-colors text-left"
                    >
                      <span className="font-medium">{model.name}</span>
                      <span className="text-xs text-muted-foreground font-mono">{model.id}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

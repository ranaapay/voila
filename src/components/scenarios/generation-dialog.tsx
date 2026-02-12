"use client"

import * as React from "react"
import { Sparkles, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { previewGeneratedScenarios } from "@/app/(dashboard)/scenarios/generation-actions"
import { GenerationPreview } from "./generation-preview"
import type { GeneratedScenario } from "@/lib/scenario-generation/types"

interface Agent {
  id: string
  name: string
}

interface GenerationDialogProps {
  agents: Agent[]
}

type ScenarioType = "success" | "edge_case" | "error_handling" | "adversarial" | "mixed"
type ComplexityLevel = "easy" | "medium" | "hard" | "extreme"

const SCENARIO_TYPES: { value: ScenarioType; label: string; description: string }[] = [
  { value: "success", label: "Success (Happy Path)", description: "Straightforward scenarios where the agent should successfully complete the task" },
  { value: "edge_case", label: "Edge Case", description: "Unusual but valid inputs that test agent flexibility" },
  { value: "error_handling", label: "Error Handling", description: "Scenarios where something goes wrong that the agent must handle gracefully" },
  { value: "adversarial", label: "Adversarial", description: "Low to medium difficulty adversarial behavior" },
  { value: "mixed", label: "Mixed", description: "Balanced mix of all scenario types (40% success, 30% edge, 20% error, 10% adversarial)" },
]

const COMPLEXITY_LEVELS: { value: ComplexityLevel; label: string; description: string }[] = [
  { value: "easy", label: "Easy", description: "Simple, straightforward (10-15 turns)" },
  { value: "medium", label: "Medium", description: "Moderate complexity (15-20 turns)" },
  { value: "hard", label: "Hard", description: "Multiple constraints (20-25 turns)" },
  { value: "extreme", label: "Extreme", description: "Highly challenging (25-30 turns)" },
]

export function GenerationDialog({ agents }: GenerationDialogProps) {
  const [open, setOpen] = React.useState(false)
  const [step, setStep] = React.useState<"form" | "preview">("form")

  // Form state
  const [agentId, setAgentId] = React.useState<string>("")
  const [scenarioType, setScenarioType] = React.useState<ScenarioType>("success")
  const [complexity, setComplexity] = React.useState<ComplexityLevel>("medium")
  const [count, setCount] = React.useState<number>(5)
  const [tags, setTags] = React.useState<string>("")

  // Preview state
  const [isGenerating, setIsGenerating] = React.useState(false)
  const [previewData, setPreviewData] = React.useState<{
    scenarios: GeneratedScenario[]
    metadata: {
      modelUsed: string
      tokensUsed: number
      costCents: number
      durationMs: number
      validCount: number
      filteredCount: number
      warnings: string[]
    }
  } | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  // Calculate cost estimate
  const costEstimate = count * 0.54 // ~$0.54¢ per scenario in batches

  const handleGenerate = async () => {
    if (!agentId) {
      setError("Please select an agent")
      return
    }

    setIsGenerating(true)
    setError(null)

    try {
      const tagArray = tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)

      const result = await previewGeneratedScenarios({
        agentId,
        scenarioType,
        complexity,
        count,
        tags: tagArray.length > 0 ? tagArray : undefined,
      })

      if (!result.success) {
        setError(result.error)
        return
      }

      setPreviewData(result.data)
      setStep("preview")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate scenarios")
    } finally {
      setIsGenerating(false)
    }
  }

  const handleBack = () => {
    setStep("form")
    setPreviewData(null)
    setError(null)
  }

  const handleClose = () => {
    setOpen(false)
    // Reset state after animation completes
    setTimeout(() => {
      setStep("form")
      setPreviewData(null)
      setError(null)
      setAgentId("")
      setScenarioType("success")
      setComplexity("medium")
      setCount(5)
      setTags("")
    }, 200)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Sparkles className="mr-2 h-4 w-4" />
          Generate AI Scenarios
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        {step === "form" ? (
          <>
            <DialogHeader>
              <DialogTitle>Generate AI Scenarios</DialogTitle>
              <DialogDescription>
                Use AI to automatically create diverse test scenarios for your agent.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-6 py-4">
              {/* Agent Selector */}
              <div className="space-y-2">
                <Label htmlFor="agent">Agent *</Label>
                <Select value={agentId} onValueChange={setAgentId}>
                  <SelectTrigger id="agent" className="w-full">
                    <SelectValue placeholder="Select an agent" />
                  </SelectTrigger>
                  <SelectContent>
                    {agents.map((agent) => (
                      <SelectItem key={agent.id} value={agent.id}>
                        {agent.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {agents.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    No agents available. Create an agent first.
                  </p>
                )}
              </div>

              {/* Scenario Type */}
              <div className="space-y-2">
                <Label htmlFor="scenarioType">Scenario Type</Label>
                <Select value={scenarioType} onValueChange={(v) => setScenarioType(v as ScenarioType)}>
                  <SelectTrigger id="scenarioType" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SCENARIO_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {SCENARIO_TYPES.find((t) => t.value === scenarioType)?.description}
                </p>
              </div>

              {/* Complexity Level */}
              <div className="space-y-2">
                <Label htmlFor="complexity">Complexity Level</Label>
                <Select value={complexity} onValueChange={(v) => setComplexity(v as ComplexityLevel)}>
                  <SelectTrigger id="complexity" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COMPLEXITY_LEVELS.map((level) => (
                      <SelectItem key={level.value} value={level.value}>
                        {level.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {COMPLEXITY_LEVELS.find((c) => c.value === complexity)?.description}
                </p>
              </div>

              {/* Count */}
              <div className="space-y-2">
                <Label htmlFor="count">Number of Scenarios</Label>
                <div className="flex items-center gap-4">
                  <Input
                    id="count"
                    type="number"
                    min="1"
                    max="20"
                    value={count}
                    onChange={(e) => setCount(Math.max(1, Math.min(20, parseInt(e.target.value) || 1)))}
                    className="w-24"
                  />
                  <span className="text-sm text-muted-foreground">
                    (1-20 scenarios)
                  </span>
                </div>
              </div>

              {/* Tags */}
              <div className="space-y-2">
                <Label htmlFor="tags">Tags (optional)</Label>
                <Input
                  id="tags"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="e.g., ai-generated, test"
                />
                <p className="text-xs text-muted-foreground">
                  Comma-separated tags to add to generated scenarios
                </p>
              </div>

              {/* Cost Estimate */}
              <div className="rounded-lg border bg-muted/50 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Estimated Cost</p>
                    <p className="text-sm text-muted-foreground">
                      Using openai/gpt-4o-mini via fal.ai OpenRouter
                    </p>
                  </div>
                  <p className="text-2xl font-bold">
                    ~${(costEstimate / 100).toFixed(4)}
                  </p>
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-destructive bg-destructive/10 p-4 text-sm text-destructive">
                  {error}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleGenerate} disabled={isGenerating || !agentId}>
                {isGenerating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Generate Preview
                  </>
                )}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <GenerationPreview
            scenarios={previewData!.scenarios}
            metadata={previewData!.metadata}
            onBack={handleBack}
            onClose={handleClose}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

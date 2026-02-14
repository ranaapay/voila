"use client"

import * as React from "react"
import { Loader2, ArrowLeft, Save, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { savePreviewedScenarios } from "@/app/(dashboard)/scenarios/generation-actions"
import { useRouter } from "next/navigation"
import type { GeneratedScenario } from "@/lib/scenario-generation/types"

interface GenerationPreviewProps {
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
  agentId: string
  onBack: () => void
  onClose: () => void
}

export function GenerationPreview({
  scenarios,
  metadata,
  agentId,
  onBack,
  onClose,
}: GenerationPreviewProps) {
  const router = useRouter()
  const [isSaving, setIsSaving] = React.useState(false)
  const [saved, setSaved] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [selectedIndices, setSelectedIndices] = React.useState<Set<number>>(
    () => new Set(scenarios.map((_, i) => i))
  )

  const allSelected = selectedIndices.size === scenarios.length
  const noneSelected = selectedIndices.size === 0

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIndices(new Set())
    } else {
      setSelectedIndices(new Set(scenarios.map((_, i) => i)))
    }
  }

  const toggleIndex = (index: number) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev)
      if (next.has(index)) {
        next.delete(index)
      } else {
        next.add(index)
      }
      return next
    })
  }

  const handleSave = async () => {
    const selected = scenarios.filter((_, i) => selectedIndices.has(i))
    if (selected.length === 0) return

    setIsSaving(true)
    setError(null)

    try {
      const result = await savePreviewedScenarios(selected, agentId)

      if (!result.success) {
        setError(result.error)
        return
      }

      setSaved(true)
      router.refresh()

      setTimeout(() => {
        onClose()
      }, 1500)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save scenarios")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Preview Generated Scenarios</DialogTitle>
        <DialogDescription>
          {scenarios.length} scenarios generated in {(metadata.durationMs / 1000).toFixed(1)}s. Select the ones you want to save.
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col min-h-0 flex-1 py-4">
        {/* Select All */}
        <label className="flex items-center gap-2 px-1 py-1 text-sm text-foreground cursor-pointer mb-2">
          <Checkbox
            checked={allSelected ? true : noneSelected ? false : "indeterminate"}
            onCheckedChange={toggleAll}
            aria-label="Select all scenarios"
          />
          Select all
        </label>

        {/* Scenario List - scrollable */}
        <div className="space-y-2 overflow-y-auto max-h-[50vh] pr-1">
          {scenarios.map((scenario, i) => (
            <label
              key={i}
              className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-opacity ${
                !selectedIndices.has(i) ? "opacity-40" : ""
              }`}
            >
              <Checkbox
                checked={selectedIndices.has(i)}
                onCheckedChange={() => toggleIndex(i)}
                aria-label={`Select ${scenario.name}`}
                className="mt-0.5"
              />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm">{scenario.name}</p>
                <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                  {scenario.personaDescription}
                </p>
                <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                  {scenario.goal}
                </p>
              </div>
              <span className="text-xs text-muted-foreground shrink-0">
                {scenario.maxTurns} turns
              </span>
            </label>
          ))}
        </div>

        {error && (
          <div className="rounded-lg border border-destructive bg-destructive/10 p-4 text-sm text-destructive mt-2">
            {error}
          </div>
        )}
      </div>

      <DialogFooter className="border-t pt-4">
        <Button variant="outline" onClick={onBack} disabled={isSaving || saved}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
        <Button onClick={handleSave} disabled={isSaving || saved || noneSelected}>
          {saved ? (
            <>
              <CheckCircle2 className="mr-2 h-4 w-4" />
              Saved!
            </>
          ) : isSaving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="mr-2 h-4 w-4" />
              Save Selected ({selectedIndices.size})
            </>
          )}
        </Button>
      </DialogFooter>
    </>
  )
}

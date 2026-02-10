"use client"

import * as React from "react"
import { Loader2, ArrowLeft, Save, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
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
  onBack: () => void
  onClose: () => void
}

export function GenerationPreview({
  scenarios,
  metadata,
  onBack,
  onClose,
}: GenerationPreviewProps) {
  const router = useRouter()
  const [isSaving, setIsSaving] = React.useState(false)
  const [saved, setSaved] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const handleSave = async () => {
    setIsSaving(true)
    setError(null)

    try {
      const result = await savePreviewedScenarios(scenarios)

      if (!result.success) {
        setError(result.error)
        return
      }

      setSaved(true)
      router.refresh()

      // Close dialog after a short delay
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
          Review the AI-generated scenarios below. Click &quot;Save All&quot; to add them to your scenario library.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4 py-4">
        {/* Metadata Summary */}
        <div className="grid grid-cols-2 gap-4 rounded-lg border bg-muted/50 p-4 text-sm md:grid-cols-4">
          <div>
            <p className="text-muted-foreground">Generated</p>
            <p className="font-medium">{scenarios.length} scenarios</p>
          </div>
          <div>
            <p className="text-muted-foreground">Cost</p>
            <p className="font-medium">${(metadata.costCents / 100).toFixed(4)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Duration</p>
            <p className="font-medium">{(metadata.durationMs / 1000).toFixed(1)}s</p>
          </div>
          <div>
            <p className="text-muted-foreground">Model</p>
            <p className="font-medium">{metadata.modelUsed.replace("llama-", "")}</p>
          </div>
        </div>

        {/* Warnings */}
        {metadata.warnings.length > 0 && (
          <div className="rounded-lg border border-yellow-500/50 bg-yellow-500/10 p-4 text-sm">
            <p className="font-medium mb-2">Warnings:</p>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              {metadata.warnings.map((warning, i) => (
                <li key={i}>{warning}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Scenarios Table */}
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[200px]">Name</TableHead>
                <TableHead>Persona</TableHead>
                <TableHead>Goal</TableHead>
                <TableHead className="w-[100px]">Max Turns</TableHead>
                <TableHead className="w-[150px]">Tags</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {scenarios.map((scenario, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">
                    {scenario.name}
                  </TableCell>
                  <TableCell className="max-w-[250px]">
                    <p className="truncate text-sm text-muted-foreground">
                      {scenario.personaDescription}
                    </p>
                  </TableCell>
                  <TableCell className="max-w-[300px]">
                    <p className="truncate text-sm">
                      {scenario.goal}
                    </p>
                  </TableCell>
                  <TableCell className="text-center">
                    {scenario.maxTurns}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {scenario.tags.slice(0, 3).map((tag, tagIndex) => (
                        <Badge key={`${i}-${tag}-${tagIndex}`} variant="outline" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                      {scenario.tags.length > 3 && (
                        <Badge variant="outline" className="text-xs">
                          +{scenario.tags.length - 3}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Scenario Details (Expandable) */}
        <details className="rounded-lg border">
          <summary className="cursor-pointer p-4 font-medium hover:bg-muted/50">
            View Detailed Scenario Information
          </summary>
          <div className="border-t p-4 space-y-6">
            {scenarios.map((scenario, i) => (
              <div key={i} className="space-y-2">
                <h4 className="font-medium">{i + 1}. {scenario.name}</h4>
                <div className="space-y-1 text-sm">
                  <p>
                    <span className="text-muted-foreground">Description:</span>{" "}
                    {scenario.description}
                  </p>
                  <p>
                    <span className="text-muted-foreground">Persona:</span>{" "}
                    {scenario.personaDescription}
                  </p>
                  <p>
                    <span className="text-muted-foreground">Goal:</span>{" "}
                    {scenario.goal}
                  </p>
                  <p>
                    <span className="text-muted-foreground">Success Criteria:</span>{" "}
                    {scenario.successCriteria}
                  </p>
                  {scenario.initialMessage && (
                    <p>
                      <span className="text-muted-foreground">Initial Message:</span>{" "}
                      &quot;{scenario.initialMessage}&quot;
                    </p>
                  )}
                </div>
                {i < scenarios.length - 1 && <div className="border-t pt-4" />}
              </div>
            ))}
          </div>
        </details>

        {error && (
          <div className="rounded-lg border border-destructive bg-destructive/10 p-4 text-sm text-destructive">
            {error}
          </div>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onBack} disabled={isSaving || saved}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
        <Button onClick={handleSave} disabled={isSaving || saved}>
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
              Save All ({scenarios.length})
            </>
          )}
        </Button>
      </DialogFooter>
    </>
  )
}

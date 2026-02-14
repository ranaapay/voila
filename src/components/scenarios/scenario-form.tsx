"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ScenarioFormProps {
  action: (formData: FormData) => void;
  defaultValues?: {
    name?: string;
    description?: string | null;
    personaDescription?: string;
    goal?: string;
    successCriteria?: string | null;
    initialMessage?: string | null;
    maxTurns?: number;
    tags?: string[] | null;
  };
  submitLabel?: string;
  agentId?: string;
}

export function ScenarioForm({
  action,
  defaultValues,
  submitLabel = "Create Scenario",
  agentId,
}: ScenarioFormProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{submitLabel}</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-6">
          {agentId && <input type="hidden" name="agentId" value={agentId} />}
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              name="name"
              defaultValue={defaultValues?.name}
              placeholder="e.g., Booking a restaurant reservation"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Input
              id="description"
              name="description"
              defaultValue={defaultValues?.description ?? ""}
              placeholder="Brief description of this scenario"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="personaDescription">Persona Description</Label>
            <Textarea
              id="personaDescription"
              name="personaDescription"
              defaultValue={defaultValues?.personaDescription}
              placeholder="Describe the caller persona. e.g., A busy professional who wants to book a table for 4 at an Italian restaurant this Friday evening."
              rows={4}
              required
            />
            <p className="text-xs text-muted-foreground">
              Describe who the simulated caller is and how they should behave.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="goal">Goal</Label>
            <Textarea
              id="goal"
              name="goal"
              defaultValue={defaultValues?.goal}
              placeholder="What should the caller try to accomplish?"
              rows={3}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="successCriteria">Success Criteria</Label>
            <Textarea
              id="successCriteria"
              name="successCriteria"
              defaultValue={defaultValues?.successCriteria ?? ""}
              placeholder="How do we know the goal was achieved?"
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="initialMessage">Initial Message (optional)</Label>
            <Input
              id="initialMessage"
              name="initialMessage"
              defaultValue={defaultValues?.initialMessage ?? ""}
              placeholder="First message the caller says. Leave empty for auto-generated."
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="maxTurns">Max Turns</Label>
              <Input
                id="maxTurns"
                name="maxTurns"
                type="number"
                min="1"
                max="100"
                defaultValue={defaultValues?.maxTurns ?? 20}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="tags">Tags (comma-separated)</Label>
              <Input
                id="tags"
                name="tags"
                defaultValue={
                  defaultValues?.tags ? defaultValues.tags.join(", ") : ""
                }
                placeholder="e.g., booking, happy-path"
              />
            </div>
          </div>

          <Button type="submit" className="w-full">
            {submitLabel}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

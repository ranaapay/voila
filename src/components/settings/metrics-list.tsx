"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { createMetric, deleteMetric, updateMetric } from "@/app/(dashboard)/settings/actions";
import { Plus, Trash2 } from "lucide-react";

interface Metric {
  id: string;
  name: string;
  description: string | null;
  rubric: string;
  scoreRange: number;
  isDefault: boolean;
}

export function MetricsList({ metrics }: { metrics: Metric[] }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-6">
      <div className="mb-4 flex justify-end">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Custom Metric
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Create Custom Metric</DialogTitle>
            </DialogHeader>
            <form
              action={async (formData) => {
                await createMetric(formData);
                setOpen(false);
              }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  name="name"
                  placeholder="e.g., Empathy"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Input
                  id="description"
                  name="description"
                  placeholder="What does this metric measure?"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rubric">Rubric</Label>
                <Textarea
                  id="rubric"
                  name="rubric"
                  placeholder="Describe the scoring criteria. The LLM judge will use this rubric to score conversations."
                  rows={6}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  The rubric tells the LLM judge how to score this metric.
                  Include descriptions for each score level (e.g., 9-10:
                  excellent, 1-2: poor).
                </p>
              </div>
              <input type="hidden" name="scoreRange" value="10" />
              <Button type="submit" className="w-full">
                Create Metric
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {metrics.map((metric) => (
          <MetricCard key={metric.id} metric={metric} />
        ))}
      </div>
    </div>
  );
}

function MetricCard({ metric }: { metric: Metric }) {
  const [editing, setEditing] = useState(false);

  return (
    <Card>
      <CardHeader
        className="cursor-pointer"
        onClick={() => setEditing(!editing)}
      >
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              {metric.name}
              {metric.isDefault && (
                <Badge variant="secondary">Default</Badge>
              )}
            </CardTitle>
            {metric.description && (
              <CardDescription className="mt-1">
                {metric.description}
              </CardDescription>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline">1-{metric.scoreRange}</Badge>
            {!metric.isDefault && (
              <form
                action={async () => {
                  if (
                    confirm("Are you sure you want to delete this metric?")
                  ) {
                    await deleteMetric(metric.id);
                  }
                }}
              >
                <Button
                  type="submit"
                  variant="ghost"
                  size="icon"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </form>
            )}
          </div>
        </div>
      </CardHeader>
      {editing && (
        <CardContent>
          <form
            action={async (formData) => {
              await updateMetric(metric.id, formData);
              setEditing(false);
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <Label>Name</Label>
              <Input name="name" defaultValue={metric.name} required />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                name="description"
                defaultValue={metric.description ?? ""}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Rubric</Label>
              <Textarea
                name="rubric"
                defaultValue={metric.rubric}
                rows={6}
                required
              />
            </div>
            <input
              type="hidden"
              name="scoreRange"
              value={metric.scoreRange}
            />
            <div className="flex gap-2">
              <Button type="submit">Save Changes</Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      )}
    </Card>
  );
}

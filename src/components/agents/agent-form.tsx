"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface AgentFormProps {
  action: (formData: FormData) => void;
  defaultValues?: {
    name?: string;
    description?: string | null;
    systemPrompt?: string;
    model?: string;
    temperature?: number | null;
    passThreshold?: number | null;
  };
  submitLabel?: string;
}

export function AgentForm({
  action,
  defaultValues,
  submitLabel = "Create Agent",
}: AgentFormProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{submitLabel}</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              name="name"
              defaultValue={defaultValues?.name}
              placeholder="e.g., Customer Support Agent"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Input
              id="description"
              name="description"
              defaultValue={defaultValues?.description ?? ""}
              placeholder="Brief description of this agent"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="systemPrompt">System Prompt</Label>
            <Textarea
              id="systemPrompt"
              name="systemPrompt"
              defaultValue={defaultValues?.systemPrompt}
              placeholder="You are a helpful customer support agent..."
              rows={8}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="model">Model</Label>
              <Select
                name="model"
                defaultValue={defaultValues?.model ?? "gpt-4o"}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select model" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>OpenAI</SelectLabel>
                    <SelectItem value="gpt-4o">GPT-4o</SelectItem>
                    <SelectItem value="gpt-4o-mini">GPT-4o Mini</SelectItem>
                  </SelectGroup>
                  <SelectGroup>
                    <SelectLabel>Google</SelectLabel>
                    <SelectItem value="gemini-2.5-pro">Gemini 2.5 Pro</SelectItem>
                    <SelectItem value="gemini-2.0-flash">Gemini 2.0 Flash</SelectItem>
                  </SelectGroup>
                  <SelectGroup>
                    <SelectLabel>Groq</SelectLabel>
                    <SelectItem value="llama-3.3-70b-versatile">Llama 3.3 70B</SelectItem>
                    <SelectItem value="llama-3.1-8b-instant">Llama 3.1 8B</SelectItem>
                    <SelectItem value="gemma2-9b-it">Gemma 2 9B</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="temperature">Temperature</Label>
              <Input
                id="temperature"
                name="temperature"
                type="number"
                step="0.1"
                min="0"
                max="2"
                defaultValue={defaultValues?.temperature ?? 0.7}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="passThreshold">Pass Threshold</Label>
            <Input
              id="passThreshold"
              name="passThreshold"
              type="number"
              step="0.5"
              min="0"
              max="10"
              defaultValue={defaultValues?.passThreshold ?? 6.0}
            />
            <p className="text-xs text-muted-foreground">
              Minimum score (0-10) for a conversation to pass evaluation. Default: 6.0
            </p>
          </div>

          <Button type="submit" className="w-full">
            {submitLabel}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

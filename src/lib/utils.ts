import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export type LedStatus = "pending" | "running" | "completed" | "failed" | "active" | "inactive" | "connecting";

export function getRunLedStatus(status: string): LedStatus {
  if (status === "completed") return "completed";
  if (status === "failed") return "failed";
  if (status === "running" || status === "evaluating") return "running";
  return "pending";
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Voila - Voice AI Hackathon Pitch",
  description:
    "Test Your Voice AI Before Your Customers Do - Automated voice AI testing platform built on Freya AI and fal.ai",
};

export default function PitchLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Minimal layout for full-screen presentation
  // Uses the project's existing design system from globals.css
  return (
    <div className="min-h-screen bg-background text-foreground overflow-hidden">
      {children}
    </div>
  );
}

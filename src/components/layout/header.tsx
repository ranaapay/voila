"use client";

import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";

export function Header() {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-[rgba(255,255,255,0.08)] bg-[#121214] px-4 grain-bg">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-2 !h-4" />
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-[#666]">
          Voila
        </span>
      </div>
    </header>
  );
}

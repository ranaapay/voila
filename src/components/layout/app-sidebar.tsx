"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Bot,
  FileText,
  Play,
  AudioLines,
  FlaskConical,
  BarChart3,
  TrendingUp,
  Palette,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar";

const mainNavItems = [
  { title: "Dashboard", href: "/", icon: LayoutDashboard },
  { title: "Agents", href: "/agents", icon: Bot },
  { title: "Scenarios", href: "/scenarios", icon: FileText },
  { title: "Test Runs", href: "/runs", icon: Play },
  { title: "Conversations", href: "/conversations", icon: AudioLines },
  { title: "Experiments", href: "/experiments", icon: FlaskConical },
];

const analyticsNavItems = [
  { title: "Analytics", href: "/analytics", icon: TrendingUp },
  { title: "Metrics", href: "/metrics", icon: BarChart3 },
  { title: "Components", href: "/components", icon: Palette },
];

export function AppSidebar() {
  const pathname = usePathname();

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  }

  return (
    <Sidebar>
      <SidebarHeader className="border-b border-[rgba(255,255,255,0.08)] px-6 py-5">
        <Link href="/" className="block">
          <h1 className="text-2xl font-bold tracking-tight text-[#E0E0E0]" style={{ textShadow: "0 0 10px rgba(255,255,255,0.1)" }}>
            Voila
          </h1>
          <span className="mt-1 block text-[11px] font-semibold uppercase tracking-[1px] text-[#666666]">
            Voice AI Evaluation Tool
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] font-semibold uppercase tracking-[1.5px] text-[#555]">
            Navigation
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNavItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton asChild isActive={isActive(item.href)}>
                    <Link href={item.href}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarSeparator />
        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] font-semibold uppercase tracking-[1.5px] text-[#555]">
            Analytics
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {analyticsNavItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton asChild isActive={isActive(item.href)}>
                    <Link href={item.href}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

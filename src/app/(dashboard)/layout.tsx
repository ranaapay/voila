import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Header } from "@/components/layout/header";
import { TestFAB } from "@/components/test-fab/test-fab";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <Header />
        <main className="hw-main-content flex-1 p-6 grain-bg">{children}</main>
      </SidebarInset>
      {process.env.NEXT_PUBLIC_SHOW_TEST_FAB === "true" && <TestFAB />}
    </SidebarProvider>
  );
}

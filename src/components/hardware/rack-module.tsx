import { cn } from "@/lib/utils";

interface RackModuleProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export function RackModule({ children, className, ...props }: RackModuleProps) {
  return (
    <div className={cn("rack-module", className)} {...props}>
      {children}
    </div>
  );
}

export function RackModuleHeader({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex items-center justify-between p-4 pb-3 border-b border-[rgba(255,255,255,0.06)]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function RackModuleBody({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("p-4 space-y-2", className)} {...props}>
      {children}
    </div>
  );
}

export function RackModuleFooter({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("px-4 pb-4", className)} {...props}>
      {children}
    </div>
  );
}

export function InfoRow({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between", className)}>
      <span className="text-[11px] text-[#A0A0A0]">{label}</span>
      <span className="text-[13px] font-medium text-[#ccc]">{value}</span>
    </div>
  );
}

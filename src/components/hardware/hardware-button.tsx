import { cn } from "@/lib/utils";
import Link from "next/link";

interface HardwareLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  children: React.ReactNode;
}

interface HardwareNativeButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  href?: undefined;
  children: React.ReactNode;
}

type HardwareButtonProps = HardwareLinkProps | HardwareNativeButtonProps;

export function HardwareButton(props: HardwareButtonProps) {
  if (props.href) {
    const { href, children, className, ...rest } = props as HardwareLinkProps;
    return (
      <span className="hw-btn-wrap">
        <Link href={href} className={cn("hw-btn", className)} {...rest}>
          {children}
        </Link>
      </span>
    );
  }

  const { children, className, ...rest } = props as HardwareNativeButtonProps;
  return (
    <span className="hw-btn-wrap">
      <button className={cn("hw-btn", className)} {...rest}>
        {children}
      </button>
    </span>
  );
}

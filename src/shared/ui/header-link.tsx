import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/** The one small action beside a screen title. */
export function HeaderLink({
  href,
  icon: Icon,
  children,
}: {
  href: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-12 items-center gap-1.5 font-semibold text-[15px] text-primary-pressed"
    >
      <Icon aria-hidden size={20} />
      {children}
    </Link>
  );
}

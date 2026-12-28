import { ChartColumn, ClipboardList, type LucideIcon, Settings, UsersRound } from "lucide-react";
import type { EmployeeRole } from "@/modules/identity/contract";
import { cn } from "@/shared/lib/cn";
import { Link } from "@/shared/ui/link";

const ITEMS: {
  href: "/orders" | "/customers" | "/dashboard" | "/settings";
  label: string;
  icon: LucideIcon;
  roles: EmployeeRole[];
}[] = [
  {
    href: "/orders",
    label: "Pesanan",
    icon: ClipboardList,
    roles: ["owner", "cashier", "operator"],
  },
  { href: "/customers", label: "Pelanggan", icon: UsersRound, roles: ["owner", "cashier"] },
  { href: "/dashboard", label: "Ringkasan", icon: ChartColumn, roles: ["owner"] },
  {
    href: "/settings",
    label: "Pengaturan",
    icon: Settings,
    roles: ["owner", "cashier", "operator"],
  },
];

export function BottomNav({
  shop,
  current,
  viewer,
}: {
  shop: string;
  current: (typeof ITEMS)[number]["href"];
  viewer: EmployeeRole;
}) {
  return (
    <nav
      aria-label="Menu utama"
      className="fixed inset-x-0 bottom-0 z-20 mx-auto flex h-[76px] max-w-md rounded-t-lg border-border border-t bg-surface px-2"
    >
      {ITEMS.filter((item) => item.roles.includes(viewer)).map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={`/s/${shop}${href}`}
          // The other menus load ahead. A copy of the open one could be older than what is on it.
          prefetch={href !== current}
          aria-current={href === current ? "page" : undefined}
          className={cn(
            "flex flex-1 flex-col items-center justify-center gap-1 text-[13px] leading-[18px]",
            href === current ? "font-bold text-primary-pressed" : "font-medium text-text-muted",
          )}
        >
          <span
            className={cn(
              "grid h-8 w-16 place-items-center rounded-full",
              href === current && "bg-surface-blue",
            )}
          >
            <Icon aria-hidden size={24} />
          </span>
          {label}
        </Link>
      ))}
    </nav>
  );
}

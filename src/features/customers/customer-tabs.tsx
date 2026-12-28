import type { CustomerTab } from "@/modules/customers/contract";
import { cn } from "@/shared/lib/cn";
import { Link } from "@/shared/ui/link";

const TABS: { value: CustomerTab; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "package", label: "Punya paket" },
  { value: "away", label: "Lama absen" },
];

/** Links, so every list has its own address and the back button works. */
export function CustomerTabs({ shop, current }: { shop: string; current: CustomerTab }) {
  return (
    <nav aria-label="Daftar pelanggan" className="flex gap-1 rounded-md bg-status-received p-1">
      {TABS.map(({ value, label }) => (
        <Link
          key={value}
          href={`/s/${shop}/customers${value === "all" ? "" : `?show=${value}`}`}
          aria-current={value === current ? "page" : undefined}
          className={cn(
            "flex min-h-12 flex-1 items-center justify-center whitespace-nowrap rounded-sm px-2 font-semibold text-[15px]",
            value === current ? "bg-surface text-primary-pressed" : "text-text-muted",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "@/shared/ui/link";

/** One line in a flush card that opens something. */
export function LinkRow({
  href,
  title,
  detail,
  children,
}: {
  href: string;
  title: ReactNode;
  detail: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="border-border border-b last:border-b-0">
      <Link href={href} className="flex min-h-[62px] items-center justify-between gap-3 py-2">
        <span className="min-w-0">
          <span className="block font-semibold text-[15px]">{title}</span>
          <span className="block font-medium text-[13px] text-text-muted">{detail}</span>
        </span>
        {children ?? <ChevronRight aria-hidden size={20} className="shrink-0" />}
      </Link>
    </li>
  );
}

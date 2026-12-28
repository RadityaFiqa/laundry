import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { Link } from "@/shared/ui/link";

/** Page frame. `nav` leaves room for the bottom navigation. */
export function Screen({
  children,
  nav = false,
  className,
}: {
  children: ReactNode;
  nav?: boolean;
  className?: string;
}) {
  return (
    <main
      className={cn(
        "mx-auto flex min-h-dvh max-w-md flex-col gap-3 px-4 pt-4",
        nav ? "pb-24" : "pb-4",
        className,
      )}
    >
      {children}
    </main>
  );
}

export function ScreenHeader({
  title,
  back,
  children,
}: {
  title: string;
  back: string;
  children?: ReactNode;
}) {
  return (
    <header className="-mt-3 flex min-h-12 items-center gap-1">
      <Link
        href={back}
        aria-label="Kembali"
        className="-ml-3 grid size-12 shrink-0 place-items-center rounded-md"
      >
        <ArrowLeft aria-hidden size={24} />
      </Link>
      <h1 className="font-semibold text-lg">{title}</h1>
      {children && <div className="ml-auto">{children}</div>}
    </header>
  );
}

/** Keeps the next step within reach of the thumb. Must be the last child of a full-height column. */
export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex flex-col gap-3 border-border border-t bg-surface px-4 pt-3 pb-4">
      {children}
    </div>
  );
}

/** `flush` leaves out the vertical padding, for lists whose rows bring their own. */
export function Card({
  children,
  className,
  flush = false,
}: {
  children: ReactNode;
  className?: string;
  flush?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-surface px-3.5",
        !flush && "py-3",
        className,
      )}
    >
      {children}
    </div>
  );
}

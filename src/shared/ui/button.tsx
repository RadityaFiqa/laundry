import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/cn";

const VARIANTS = {
  primary: "bg-primary text-on-primary active:bg-primary-pressed",
  secondary: "bg-surface-blue text-primary-pressed",
  outline: "border border-border-control bg-surface text-text",
  danger: "border border-status-alert bg-surface text-status-alert",
};

type Look = { variant?: keyof typeof VARIANTS; size?: "lg" | "md" };

const look = ({ variant = "primary", size = "lg" }: Look, className?: string) =>
  cn(
    "flex cursor-pointer items-center justify-center gap-2 rounded-md px-4 text-center font-semibold",
    size === "lg" ? "min-h-14 text-base" : "min-h-12 text-[15px]",
    VARIANTS[variant],
    className,
  );

export function Button({ variant, size, className, ...props }: ComponentProps<"button"> & Look) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        look({ variant, size }, className),
        "disabled:cursor-default disabled:border-transparent disabled:bg-status-received disabled:text-text-muted",
      )}
    />
  );
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & Look) {
  return <Link {...props} className={look({ variant, size }, className)} />;
}

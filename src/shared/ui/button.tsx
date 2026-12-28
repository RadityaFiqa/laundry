"use client";
import { type ComponentProps, useSyncExternalStore } from "react";
import { cn } from "@/shared/lib/cn";
import { Link } from "@/shared/ui/link";

const VARIANTS = {
  primary: "bg-primary text-on-primary active:brightness-90",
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

const never = () => () => {};
/** False in the server-rendered page, until the browser has taken over. */
const useHydrated = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

/**
 * A submit button works only once the page has loaded. Before that the browser would send the form
 * by itself, and put a password or a phone number in the address.
 */
export function Button({
  variant,
  size,
  className,
  disabled,
  ...props
}: ComponentProps<"button"> & Look) {
  const isEarly = !useHydrated() && props.type === "submit";
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || isEarly}
      className={cn(
        look({ variant, size }, className),
        !isEarly &&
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

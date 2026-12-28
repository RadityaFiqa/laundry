"use client";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { previousPath, stepTo } from "@/shared/lib/navigation";

/** The link for every staff screen. It keeps the back button of the phone short. */
export function Link({ href, ...rest }: ComponentProps<typeof NextLink> & { href: string }) {
  const from = usePathname();
  return (
    <NextLink
      {...rest}
      href={href}
      replace={stepTo(from, href) === "replace"}
      onNavigate={(event) => {
        if (stepTo(from, href, previousPath()) !== "back") return;
        event.preventDefault();
        window.history.back();
      }}
    />
  );
}

"use client";
import { useParams } from "next/navigation";

/** The branch in the address, and links that stay inside it. Outside a branch links stay as they are. */
export function useShop() {
  const { shop = "" } = useParams<{ shop?: string }>();
  return { shop, path: (to: string) => (shop ? `/s/${shop}${to}` : to) };
}

"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** For a screen written by the server and loaded ahead: shows it at once, then brings it up to date. */
export function RefreshOnOpen() {
  const router = useRouter();
  useEffect(() => router.refresh(), [router]);
  return null;
}

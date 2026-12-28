"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * The back button of the phone goes to the orders of the branch, and from there out of the app.
 * So the history holds the orders and at most one screen on top of it: leaving the orders adds an
 * entry, and moving between other screens replaces it.
 */
const isHome = (path: string) => /^\/s\/[^/]+\/orders$/.test(path);
const isStaffPath = (path: string) => /^\/(s\/|shops|dashboard|period)/.test(path);

export type Step = "push" | "replace" | "back";

/** `previous` is the path of the history entry below the current one, when the browser tells. */
export function stepTo(from: string, href: string, previous?: string): Step {
  if (!isStaffPath(from)) return "push";
  if (isHome(from)) return isHome(href) ? "replace" : "push";
  return isHome(href) && previous === href ? "back" : "replace";
}

/** Older browsers do not tell. They get one extra press of the back button. */
export function previousPath() {
  if (!("navigation" in window)) return undefined;
  const { currentEntry } = window.navigation;
  const url = currentEntry && window.navigation.entries()[currentEntry.index - 1]?.url;
  return url ? new URL(url).pathname : undefined;
}

/** For moving on from code. Links do the same through `shared/ui/link`. */
export function useGo() {
  const router = useRouter();
  const from = usePathname();
  return (href: string) => {
    const step = stepTo(from, href, previousPath());
    if (step === "back") window.history.back();
    else router[step](href);
  };
}

/** After choosing another branch, the back button opens the orders of that one. */
export function useBackToSameShop() {
  const router = useRouter();
  const path = usePathname();
  const shop = /^\/s\/([^/]+)/.exec(path)?.[1];
  useEffect(() => {
    if (!shop) return;
    const onBack = () => {
      const { pathname } = window.location;
      const home = `/s/${shop}/orders`;
      if (isHome(pathname) && pathname !== home) router.replace(home);
    };
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, [shop, router]);
}

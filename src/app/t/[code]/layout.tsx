import type { Metadata } from "next";
import type { ReactNode } from "react";

/** Chat apps show this as a preview, so it says nothing about the order. */
export const metadata: Metadata = {
  title: "Lacak cucian",
  description: "Lihat status cucian Anda.",
  openGraph: { title: "Lacak cucian", description: "Lihat status cucian Anda." },
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function TrackingLayout({ children }: { children: ReactNode }) {
  return children;
}

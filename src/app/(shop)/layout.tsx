import type { ReactNode } from "react";
import { AppUpdates } from "@/features/app-updates/app-updates";

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AppUpdates />
      {children}
    </>
  );
}

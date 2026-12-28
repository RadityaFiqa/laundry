import type { ReactNode } from "react";
import { AppUpdates } from "@/features/app-updates/app-updates";
import { BackToOrders } from "@/features/shell/back-to-orders";

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AppUpdates />
      <BackToOrders />
      {children}
    </>
  );
}

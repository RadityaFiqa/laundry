"use client";
import { CustomerPicker } from "@/features/customers/customer-picker";
import { useGo } from "@/shared/lib/navigation";
import { useShop } from "@/shared/lib/use-shop";
import { chooseCustomer } from "./draft";

export function SelectCustomer({ next }: { next: string }) {
  const { shop } = useShop();
  const go = useGo();
  return (
    <CustomerPicker
      onChoose={({ id, name, whatsapp }) => {
        chooseCustomer(shop, { id, name, whatsapp });
        go(next);
      }}
    />
  );
}

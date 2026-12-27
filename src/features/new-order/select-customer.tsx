"use client";
import { useRouter } from "next/navigation";
import { CustomerPicker } from "@/features/customers/customer-picker";
import { useShop } from "@/shared/lib/use-shop";
import { chooseCustomer } from "./draft";

export function SelectCustomer({ next }: { next: string }) {
  const { shop } = useShop();
  const router = useRouter();
  return (
    <CustomerPicker
      onChoose={({ id, name, whatsapp }) => {
        chooseCustomer(shop, { id, name, whatsapp });
        router.push(next);
      }}
    />
  );
}

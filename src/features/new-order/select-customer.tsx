"use client";
import { useRouter } from "next/navigation";
import { CustomerPicker } from "@/features/customers/customer-picker";
import { useShop } from "@/shared/lib/use-shop";
import { updateDraft, useDraft } from "./draft";

export function SelectCustomer({ next }: { next: string }) {
  const { shop } = useShop();
  const router = useRouter();
  const draft = useDraft();
  return (
    <CustomerPicker
      onChoose={({ id, name, whatsapp }) => {
        // Vouchers and packages belong to one customer.
        updateDraft(shop, {
          customer: { id, name, whatsapp },
          ...(draft?.customer?.id === id ? {} : { benefit: null, benefitChosen: false }),
        });
        router.push(next);
      }}
    />
  );
}

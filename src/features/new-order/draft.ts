"use client";
import { z } from "zod";
import { customerSchema } from "@/modules/customers/contract";
import { benefitInput } from "@/modules/promotions/contract";
import { createStoredValue, useStoredValue } from "@/shared/lib/stored-value";

/** The order being written. It survives a reload, and holds no prices: those come from the server. */
const draftSchema = z.object({
  id: z.uuid(),
  paymentId: z.uuid(),
  customer: customerSchema.nullable(),
  items: z.array(
    z.object({ kind: z.enum(["service", "package"]), id: z.uuid(), quantity: z.number() }),
  ),
  benefit: benefitInput.nullable(),
  /** The cashier picked or removed one, so nothing is filled in for them any more. */
  benefitChosen: z.boolean().default(false),
  dueOn: z.string().nullable(),
  bagCount: z.int().min(1),
  notes: z.string(),
});
export type Draft = z.infer<typeof draftSchema>;
export type DraftItem = Draft["items"][number];

const store = createStoredValue(
  "laundryku.draft-order",
  (value) => draftSchema.safeParse(value).data ?? null,
);

/** Both ids are made here, on the phone, so a repeated save cannot store the order twice. */
const emptyDraft = (): Draft => ({
  id: crypto.randomUUID(),
  paymentId: crypto.randomUUID(),
  customer: null,
  items: [],
  benefit: null,
  benefitChosen: false,
  dueOn: null,
  bagCount: 1,
  notes: "",
});

export const useDraft = () => useStoredValue(store);
export const clearDraft = () => store.write(null);
export const updateDraft = (changes: Partial<Draft>) =>
  store.write({ ...(store.read() ?? emptyDraft()), ...changes });

/** Zero removes the line. A benefit is chosen again when the contents change. */
export function setItem(item: DraftItem) {
  const items = store.read()?.items ?? [];
  const index = items.findIndex((row) => row.id === item.id);
  const next =
    index < 0 ? [...items, item] : items.map((row, position) => (position === index ? item : row));
  updateDraft({
    items: next.filter((row) => row.quantity > 0),
    benefit: null,
    benefitChosen: false,
    dueOn: null,
  });
}

/** Called when an order turns out to be stored. */
export function clearDraftOf(orderId: string) {
  if (store.read()?.id === orderId) clearDraft();
}

export const draftToQuote = (draft: Draft) => ({
  customerId: draft.customer?.id ?? "",
  // Safe: packages are only ever added in whole numbers, and the server checks again.
  items: draft.items,
  benefit: draft.benefit,
});

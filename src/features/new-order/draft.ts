"use client";
import { z } from "zod";
import { customerSchema } from "@/modules/customers/contract";
import { benefitInput } from "@/modules/promotions/contract";
import { createStoredValue, useStoredValue } from "@/shared/lib/stored-value";
import { useShop } from "@/shared/lib/use-shop";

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
  /** Off when the customer keeps their kilos for later. */
  usePackages: z.boolean().default(true),
  dueOn: z.string().nullable(),
  bagCount: z.int().min(1),
  notes: z.string(),
});
export type Draft = z.infer<typeof draftSchema>;
export type DraftItem = Draft["items"][number];

const KEY = "laundryku.draft-order";
const stores = new Map<string, ReturnType<typeof createDraftStore>>();
const createDraftStore = (shop: string) =>
  createStoredValue(`${KEY}.${shop}`, (value) => draftSchema.safeParse(value).data ?? null);

/** One draft per branch, because services, prices, and customers differ between them. */
function storeOf(shop: string) {
  const store = stores.get(shop) ?? createDraftStore(shop);
  stores.set(shop, store);
  return store;
}

/** Both ids are made here, on the phone, so a repeated save cannot store the order twice. */
const emptyDraft = (): Draft => ({
  id: crypto.randomUUID(),
  paymentId: crypto.randomUUID(),
  customer: null,
  items: [],
  benefit: null,
  benefitChosen: false,
  usePackages: true,
  dueOn: null,
  bagCount: 1,
  notes: "",
});

export function useDraft() {
  return useStoredValue(storeOf(useShop().shop));
}
export const clearDraft = (shop: string) => storeOf(shop).write(null);
export const updateDraft = (shop: string, changes: Partial<Draft>) =>
  storeOf(shop).write({ ...(storeOf(shop).read() ?? emptyDraft()), ...changes });

/** Discounts depend on what is left to pay, so they are chosen again when that changes. */
const NO_BENEFIT = { benefit: null, benefitChosen: false };

/** Discounts and packages belong to one customer, so another customer starts without them. */
export function chooseCustomer(shop: string, customer: NonNullable<Draft["customer"]>) {
  const isSame = storeOf(shop).read()?.customer?.id === customer.id;
  updateDraft(shop, { customer, ...(isSame ? {} : { ...NO_BENEFIT, usePackages: true }) });
}

/** Zero removes the line. A benefit is chosen again when the contents change. */
export function setItem(shop: string, item: DraftItem) {
  const items = storeOf(shop).read()?.items ?? [];
  const index = items.findIndex((row) => row.id === item.id);
  const next =
    index < 0 ? [...items, item] : items.map((row, position) => (position === index ? item : row));
  updateDraft(shop, {
    items: next.filter((row) => row.quantity > 0),
    ...NO_BENEFIT,
    dueOn: null,
  });
}

/**
 * How to pay for weight that packages may cover: with a new package, at the normal price, or
 * without packages at all. `offers` are the packages that could be sold for it.
 */
export function payWeight(
  shop: string,
  offers: string[],
  choice: { packageId: string } | "normal" | "without",
) {
  const items = (storeOf(shop).read()?.items ?? []).filter((row) => !offers.includes(row.id));
  updateDraft(shop, {
    items:
      typeof choice === "string"
        ? items
        : [...items, { kind: "package", id: choice.packageId, quantity: 1 }],
    usePackages: choice !== "without",
    ...NO_BENEFIT,
  });
}

/** Called when an order turns out to be stored. */
export function clearDraftOf(shop: string, orderId: string) {
  if (storeOf(shop).read()?.id === orderId) clearDraft(shop);
}

/** Drafts hold a customer's name and number, so none stays behind after signing out. */
export function clearAllDrafts() {
  for (const shop of stores.keys()) clearDraft(shop);
  try {
    for (const key of Object.keys(window.localStorage))
      if (key.startsWith(KEY)) window.localStorage.removeItem(key);
  } catch {
    // Storage is switched off, so there is nothing to remove.
  }
}

export const draftToQuote = (draft: Draft) => ({
  customerId: draft.customer?.id ?? "",
  // Safe: packages are only ever added in whole numbers, and the server checks again.
  items: draft.items,
  benefit: draft.benefit,
  usePackages: draft.usePackages,
});

import { randomUUID } from "node:crypto";
import type { ShopActor } from "@/modules/identity";
import type { CreateOrderInput } from "@/modules/orders/contract";
import { seed } from "../../scripts/seed-data";
import { resetDatabase } from "./reset";

type Seeded = Awaited<ReturnType<typeof seed>>;

/** Someone at work in one branch, without going through enterShop. */
export const inShop = (
  { id, name, role, businessId }: Seeded["owner"],
  shop: Seeded["shop"],
): ShopActor => ({
  id,
  name,
  role,
  businessId,
  shopId: shop.id,
  shopCode: shop.code,
  shopName: shop.name,
  timeZone: shop.timeZone,
});

/** Test files share one database, so each starts by emptying it. */
export async function freshSeed() {
  await resetDatabase();
  const data = await seed();
  return {
    ...data,
    as: {
      owner: inShop(data.owner, data.shop),
      cashier: inShop(data.cashier, data.shop),
      operator: inShop(data.operator, data.shop),
    },
  };
}

export const fulfilled = (results: PromiseSettledResult<unknown>[]) =>
  results.filter((result) => result.status === "fulfilled").length;

/** Runs a fresh order through the module, with one line of the first service unless told otherwise. */
export function orderInput(
  data: Awaited<ReturnType<typeof freshSeed>>,
  changes: Partial<CreateOrderInput> = {},
): CreateOrderInput {
  return {
    id: randomUUID(),
    customerId: data.orders[2]?.customerId ?? "",
    items: [{ kind: "service", id: data.services[0]?.id ?? "", quantity: 3 }],
    benefit: null,
    usePackages: true,
    expectedQuota: 0,
    dueOn: null,
    bagCount: 1,
    notes: null,
    payment: null,
    expectedTotal: 24_000,
    ...changes,
  };
}

export const cash = (amount: number) => ({ id: randomUUID(), method: "cash" as const, amount });

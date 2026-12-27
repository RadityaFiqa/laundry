import { sql } from "drizzle-orm";
import { afterAll, beforeEach, expect, it } from "vitest";
import {
  getFeedbackInbox,
  getFeedbackPage,
  resolveFeedback,
  submitFeedback,
} from "@/modules/feedback";
import type { ShopActor } from "@/modules/identity";
import {
  cancelOrder,
  changeOrderStatus,
  createOrder,
  getOrder,
  handOverOrder,
  quoteOrder,
} from "@/modules/orders";
import { getPromotionOverview, listPublicOffers, savePromotion } from "@/modules/promotions";
import { updateFeedbackSettings } from "@/modules/shops";
import { closeDb, db } from "@/server/db/client";
import { feedback, vouchers } from "@/server/db/schema";
import { cash, freshSeed, fulfilled, orderInput } from "./helpers";

let data: Awaited<ReturnType<typeof freshSeed>>;
let cashier: ShopActor;
let owner: ShopActor;
let customerId: string;
const wash = (quantity: number) => ({
  items: [{ kind: "service" as const, id: data.services[0]?.id ?? "", quantity }],
  customerId,
});

beforeEach(async () => {
  data = await freshSeed();
  cashier = data.as.cashier;
  owner = data.as.owner;
  customerId = data.orders[3]?.customerId ?? "";
});
afterAll(closeDb);

/** The seeded order that is ready and paid. */
async function handedOver() {
  const { id, trackingCode } = data.orders[3] as (typeof data.orders)[number];
  await handOverOrder(cashier, { id, payment: null });
  return { id, code: trackingCode };
}
const answer = (code: string, rating = 5) => ({ code, rating, topics: [], comment: "Bagus" });

it("takes feedback once per order and gives one discount, whatever the stars", async () => {
  const { code } = await handedOver();
  await Promise.all([1, 2, 3].map(() => submitFeedback(answer(code, 1))));
  expect(await db().$count(feedback)).toBe(1);
  const issued = await db().select().from(vouchers);
  expect(issued).toMatchObject([{ amount: 5000, customerId }]);
  expect(await getFeedbackPage(code)).toMatchObject({
    sent: { comment: "Bagus", voucher: { amount: 5000 } },
  });

  const inbox = await getFeedbackInbox(owner);
  expect(inbox.items).toMatchObject([{ needsFollowUp: true, rating: 1 }]);
  await resolveFeedback(owner, inbox.items[0]?.id ?? "");
  expect((await getFeedbackInbox(owner)).items).toMatchObject([
    { needsFollowUp: false, resolvedBy: "Raka" },
  ]);
  await expect(getFeedbackInbox(cashier)).rejects.toMatchObject({ code: "FORBIDDEN" });
});

it("gives the feedback discount once per registered number, also for orders at the same moment", async () => {
  const second = data.orders[3] as (typeof data.orders)[number];
  const orders = await Promise.all(
    [1, 2, 3].map(async () => {
      const order = await createOrder(cashier, orderInput(data, wash(3)));
      await changeOrderStatus(cashier, order.id, { from: "received", to: "ready", shelf: "A1" });
      await handOverOrder(cashier, { id: order.id, payment: cash(24_000) });
      return order;
    }),
  );
  expect((await getOrder(cashier, orders[0]?.id ?? "")).messages.completed).toContain("Rp5.000");
  const codes = orders.map((order) => order.trackingUrl.split("/").at(-1) ?? "");
  await Promise.all(codes.map((code) => submitFeedback(answer(code))));
  // Every order keeps its feedback, but only one discount was given.
  expect(await db().$count(feedback)).toBe(3);
  expect(await db().$count(vouchers)).toBe(1);
  // Also after it expired, and the message no longer promises one.
  await db().execute(
    sql`update vouchers set issued_at = now() - interval '2 days', expires_at = now() - interval '1 day'`,
  );
  await handOverOrder(cashier, { id: second.id, payment: null });
  await submitFeedback(answer(second.trackingCode));
  expect(await db().$count(vouchers)).toBe(1);
  expect((await getFeedbackPage(second.trackingCode))?.sent).toMatchObject({ comment: "Bagus" });
  expect((await getFeedbackPage(second.trackingCode))?.sent?.voucher).toBeFalsy();
  expect((await getOrder(cashier, second.id)).messages.completed).not.toContain("Rp5.000");
});

it("refuses feedback before the laundry is collected, or for an unknown code", async () => {
  await expect(submitFeedback(answer(data.orders[0]?.trackingCode ?? ""))).rejects.toMatchObject({
    code: "RULE_VIOLATION",
  });
  await expect(submitFeedback(answer("x".repeat(22)))).rejects.toMatchObject({
    code: "NOT_FOUND",
  });
});

it("takes feedback without a discount when the shop turned it off", async () => {
  await updateFeedbackSettings(owner, {
    feedbackVoucherEnabled: false,
    feedbackVoucherAmount: null,
    feedbackVoucherValidDays: null,
    googleReviewUrl: null,
  });
  await submitFeedback(answer((await handedOver()).code));
  expect(await db().$count(vouchers)).toBe(0);
});

it("lets one of twelve cashiers use a voucher, and returns it when the order is cancelled", async () => {
  await submitFeedback(answer((await handedOver()).code));
  const quote = await quoteOrder(cashier, orderInput(data, wash(3)));
  const option = quote.options.find((row) => row.kind === "voucher");
  expect(option).toMatchObject({ amount: 5000, blocked: null });
  const benefit = { kind: "voucher" as const, id: option?.id ?? "" };
  const results = await Promise.allSettled(
    Array.from({ length: 12 }, () =>
      createOrder(cashier, orderInput(data, { ...wash(3), benefit, expectedTotal: 19_000 })),
    ),
  );
  expect(fulfilled(results)).toBe(1);
  const winner = results.find((row) => row.status === "fulfilled");
  if (winner?.status !== "fulfilled") throw new Error("unreachable");
  expect(winner.value).toMatchObject({
    total: 19_000,
    benefit: { label: "Promo feedback", amount: 5000 },
  });

  await cancelOrder(owner, winner.value.id, "Salah pelanggan");
  await createOrder(cashier, orderInput(data, { ...wash(3), benefit, expectedTotal: 19_000 }));
});

it("rejects an expired voucher and someone else's voucher", async () => {
  await submitFeedback(answer((await handedOver()).code));
  const [voucher] = await db().select().from(vouchers);
  const benefit = { kind: "voucher" as const, id: voucher?.id ?? "" };
  await expect(
    createOrder(cashier, orderInput(data, { benefit, expectedTotal: 19_000 })),
  ).rejects.toMatchObject({ code: "RULE_VIOLATION" });
  await db().execute(
    sql`update vouchers set issued_at = now() - interval '2 days', expires_at = now() - interval '1 day'`,
  );
  await expect(
    createOrder(cashier, orderInput(data, { ...wash(3), benefit, expectedTotal: 19_000 })),
  ).rejects.toMatchObject({ code: "RULE_VIOLATION" });
  expect((await quoteOrder(cashier, orderInput(data, wash(3)))).options).not.toContainEqual(
    expect.objectContaining({ kind: "voucher" }),
  );
});

it("applies a percentage from its minimum on, inside its dates only", async () => {
  const benefit = { kind: "promotion" as const, id: data.promotion.id };
  const order = await createOrder(
    cashier,
    orderInput(data, { ...wash(10), benefit, expectedTotal: 72_000 }),
  );
  expect(order).toMatchObject({ subtotal: 80_000, total: 72_000 });
  await expect(
    createOrder(cashier, orderInput(data, { ...wash(3), benefit, expectedTotal: 21_600 })),
  ).rejects.toMatchObject({ code: "RULE_VIOLATION" });
  const [promotion] = (await getPromotionOverview(owner)).promotions;
  if (!promotion) throw new Error("No promotion");
  const { id, state: _state, ...rule } = promotion;
  await savePromotion(owner, id, { ...rule, startsOn: "2020-01-01", endsOn: "2020-01-31" });
  await expect(
    createOrder(cashier, orderInput(data, { ...wash(10), benefit, expectedTotal: 72_000 })),
  ).rejects.toMatchObject({ code: "RULE_VIOLATION" });
  expect((await listPublicOffers(data.shop.id, "Asia/Jakarta")).promotions).toEqual([]);
  // The stored order keeps its discount.
  expect((await getOrder(cashier, order.id)).total).toBe(72_000);
});

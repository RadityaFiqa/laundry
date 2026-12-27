import "server-only";
import { randomBytes } from "node:crypto";
import { findServices } from "@/modules/catalog";
import { getCustomer } from "@/modules/customers";
import {
  authorize,
  type Employee,
  listShops,
  recordActivity,
  type ShopActor,
} from "@/modules/identity";
import {
  assertSoldPackagesUnused,
  findPackages,
  listOrderPackages,
  listOrderUsages,
  planOrderPackages,
  storePackages,
} from "@/modules/packages";
import {
  getBalance,
  listOrderPayments,
  recordPayment,
  voidOrderPayments,
} from "@/modules/payments";
import {
  applyBenefit,
  describeOrderBenefit,
  hasReceivedVoucher,
  listBenefits,
  type PricedLine,
  priceBenefit,
  releaseBenefits,
} from "@/modules/promotions";
import {
  describeToday,
  fillMessage,
  getShop,
  PACKAGE_MESSAGE,
  readyTimeOn,
  readyTimes,
  suggestReady,
} from "@/modules/shops";
import { db, type Executor, inTransaction } from "@/server/db/client";
import { env } from "@/server/env";
import { AppError } from "@/shared/lib/app-error";
import { dayOf } from "@/shared/lib/dates";
import { formatDateTime, formatQuantity, formatRupiah, lineTotal } from "@/shared/lib/format";
import { formatOrderNumber } from "@/shared/lib/order-number";
import type {
  ChangeStatusesInput,
  ChangeStatusInput,
  CreateOrderInput,
  HandoverInput,
  OrderBoard,
  OrderCard,
  OrderDetail,
  OrderItemInput,
  Quote,
  QuoteInput,
} from "./contract";
import {
  assertCanHandOver,
  assertCanMove,
  assertNotCancelled,
  dueInstant,
  summarizeQuantity,
  toTrackingStage,
} from "./domain";
import * as repository from "./repository";

// --- Making an order

type Line = PricedLine & { packageId: string | null; name: string; turnaroundDays: number };

/** Names and prices always come from the database. The phone only sends ids and quantities. */
async function priceItems(
  executor: Executor,
  shopId: string,
  items: OrderItemInput[],
): Promise<Line[]> {
  const services = new Map((await findServices(shopId, executor)).map((row) => [row.id, row]));
  const packages = new Map((await findPackages(shopId, executor)).map((row) => [row.id, row]));
  return items.map(({ kind, id, quantity }) => {
    if (kind === "package") {
      const item = packages.get(id);
      if (!item?.isActive) throw new AppError("RULE_VIOLATION", "Paket ini tidak dijual lagi.");
      return {
        serviceId: null,
        packageId: id,
        name: item.name,
        unit: "package",
        unitPrice: item.price,
        quantity,
        subtotal: item.price * quantity,
        turnaroundDays: 0,
      };
    }
    const item = services.get(id);
    if (!item?.isActive) throw new AppError("RULE_VIOLATION", "Layanan ini tidak dijual lagi.");
    if (item.unit !== "kg" && !Number.isInteger(quantity))
      throw new AppError("VALIDATION", `Jumlah ${item.name} harus bilangan bulat.`);
    return {
      serviceId: id,
      packageId: null,
      name: item.name,
      unit: item.unit,
      unitPrice: item.price,
      quantity,
      subtotal: lineTotal(item.price, quantity),
      turnaroundDays: item.turnaroundDays,
    };
  });
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const longestOf = (lines: Line[]) => Math.max(0, ...lines.map((line) => line.turnaroundDays));

/** What the order would cost now. Saving works it out again. */
export async function quoteOrder(actor: ShopActor, input: QuoteInput): Promise<Quote> {
  authorize(actor, "orders:create");
  const { shopId, timeZone } = actor;
  const [lines] = await Promise.all([
    priceItems(db(), shopId, input.items),
    // Refuses a customer of another branch, whose packages and discounts would show here.
    getCustomer(db(), shopId, input.customerId),
  ]);
  const now = new Date();
  const { customerId, benefit } = input;
  const plan = await planOrderPackages(db(), {
    shopId,
    customerId,
    lines,
    timeZone,
    enabled: input.usePackages,
    lock: false,
  });
  const unpaid = plan.unpaid(lines);
  const [{ openingHours }, options, priced] = await Promise.all([
    getShop(shopId),
    listBenefits({ shopId, customerId, lines: unpaid, timeZone }),
    benefit ? priceBenefit(db(), { shopId, customerId, benefit, lines: unpaid, timeZone }) : null,
  ]);
  const subtotal = sum(lines.map((line) => line.subtotal));
  const longestDays = longestOf(lines);
  return {
    timeZone,
    items: lines,
    subtotal,
    packages: plan.details,
    quota: plan.quota,
    packageCovered: plan.covered,
    benefit: priced && { label: priced.label, amount: priced.discountAmount },
    total: subtotal - plan.covered - (priced?.discountAmount ?? 0),
    today: dayOf(now, timeZone),
    suggestedDueOn: suggestReady(now, longestDays, openingHours, timeZone).date,
    readyTimes: readyTimes(openingHours),
    longestDays,
    hasLaundry: lines.some((line) => line.serviceId),
    sellsPackage: lines.some((line) => line.packageId),
    options,
  };
}

export async function createOrder(actor: ShopActor, input: CreateOrderInput) {
  authorize(actor, "orders:create");
  const { shopId, timeZone } = actor;
  await inTransaction(actor.id, async (tx) => {
    await repository.lockNewId(tx, input.id);
    const stored = await repository.findDetail(tx, shopId, input.id);
    if (stored) {
      const items = await repository.listItemQuantities(tx, input.id);
      const isSame =
        stored.total === input.expectedTotal &&
        items.length === input.items.length &&
        input.items.every(({ id, quantity }) =>
          items.some((item) => item.id === id && Number(item.quantity) === quantity),
        );
      if (isSame) return;
      // Saved earlier while the connection dropped, and changed on the phone since.
      throw new AppError(
        "CONFLICT",
        `Nota ini sudah tersimpan sebagai ${formatOrderNumber(stored.orderDate, stored.dailyNumber)} dengan isi berbeda. Kosongkan nota, lalu cari nomor itu di Pesanan.`,
      );
    }

    const now = new Date();
    const orderDate = dayOf(now, timeZone);
    const customer = await getCustomer(tx, shopId, input.customerId, true);
    const lines = await priceItems(tx, shopId, input.items);
    const plan = await planOrderPackages(tx, {
      shopId,
      customerId: customer.id,
      lines,
      timeZone,
      enabled: input.usePackages,
      lock: true,
    });
    if (plan.quota !== input.expectedQuota)
      throw new AppError(
        "CONFLICT",
        `Sisa kuota baru saja berubah menjadi ${formatQuantity(plan.quota, "kg")}. Periksa nota lagi.`,
      );
    const benefit = input.benefit
      ? await priceBenefit(tx, {
          shopId,
          customerId: customer.id,
          benefit: input.benefit,
          lines: plan.unpaid(lines),
          timeZone,
        })
      : null;
    const total =
      sum(lines.map((line) => line.subtotal)) - plan.covered - (benefit?.discountAmount ?? 0);
    if (total !== input.expectedTotal)
      throw new AppError(
        "CONFLICT",
        `Harga baru saja berubah. Total sekarang ${formatRupiah(total)}. Periksa nota lagi.`,
      );
    const sellsPackage = lines.some((line) => line.packageId);
    if (sellsPackage && (input.payment?.amount ?? 0) < total)
      throw new AppError("RULE_VIOLATION", "Nota yang berisi paket prabayar harus dibayar lunas.");

    // An order that only sells a package has nothing to wash, so it is finished at once.
    const hasLaundry = lines.some((line) => line.serviceId);
    const { openingHours } = await getShop(shopId, tx);
    const dueOn = input.dueOn ?? suggestReady(now, longestOf(lines), openingHours, timeZone).date;
    const saved = await repository.insertOrder(
      tx,
      {
        shopId,
        id: input.id,
        orderDate,
        dailyNumber: await repository.takeDailyNumber(tx, shopId, orderDate),
        trackingCode: randomBytes(17).toString("base64url").slice(0, 22),
        customerId: customer.id,
        status: hasLaundry ? "received" : "completed",
        completedAt: hasLaundry ? null : now,
        receivedAt: now,
        dueAt: hasLaundry
          ? dueInstant(dueOn, readyTimeOn(dueOn, openingHours), now, timeZone)
          : now,
        bagCount: input.bagCount,
        notes: input.notes,
        promotionId: benefit?.input.kind === "promotion" ? benefit.input.id : null,
        discountAmount: benefit?.discountAmount ?? 0,
        createdBy: actor.id,
      },
      lines.map((line) => ({
        serviceId: line.serviceId,
        packageId: line.packageId,
        itemName: line.name,
        unit: line.unit,
        unitPrice: line.unitPrice,
        quantity: String(line.quantity),
      })),
    );
    if (benefit) await applyBenefit(tx, { benefit, customerId: customer.id, orderId: input.id });
    await storePackages(tx, {
      shopId,
      customerId: customer.id,
      orderId: input.id,
      timeZone,
      plan,
      items: saved.flatMap(({ id, packageId, quantity }) =>
        packageId ? [{ orderItemId: id, packageId, count: Number(quantity) }] : [],
      ),
    });
    await recordActivity(tx, actor, { action: "order_created", subjectId: input.id });
    if (input.payment) await recordPayment(tx, actor, input.id, input.payment);
  });
  return getOrder(actor, input.id);
}

// --- Reading orders

type CardRow = Awaited<ReturnType<typeof repository.listActive>>[number];

async function toCards(rows: CardRow[]): Promise<OrderCard[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  const [items, readyTimes] = await Promise.all([
    repository.listItems(db(), ids),
    repository.findReadyTimes(db(), ids),
  ]);
  return rows.map((row) => {
    const own = items
      .filter((item) => item.orderId === row.id)
      .map(({ unit, quantity }) => ({ unit, quantity: Number(quantity) }));
    return {
      id: row.id,
      number: formatOrderNumber(row.orderDate, row.dailyNumber),
      customerName: row.customerName,
      status: row.status,
      dueAt: row.dueAt.toISOString(),
      readySince: readyTimes.get(row.id)?.toISOString() ?? null,
      holdReason: row.holdReason,
      shelf: row.shelf,
      cancelled: row.cancelledAt !== null,
      quantityText: summarizeQuantity(own),
      kilos: sum(own.filter((item) => item.unit === "kg").map((item) => item.quantity)),
      total: row.total ?? 0,
      paid: row.paid ?? 0,
      balanceDue: row.balanceDue ?? 0,
    };
  });
}

export async function getOrderBoard(actor: ShopActor): Promise<OrderBoard> {
  authorize(actor, "orders:read");
  const rows = await repository.listActive(db(), actor.shopId);
  return { timeZone: actor.timeZone, orders: await toCards(rows) };
}

export async function searchOrders(actor: ShopActor, query: string): Promise<OrderCard[]> {
  authorize(actor, "orders:read");
  return toCards(await repository.search(db(), actor.shopId, query.trim(), 30));
}

export async function getOrder(actor: ShopActor, id: string): Promise<OrderDetail> {
  authorize(actor, "orders:read");
  const row = await repository.findDetail(db(), actor.shopId, id);
  if (!row) throw new AppError("NOT_FOUND", "Pesanan tidak ditemukan.");
  const [shop, [card], items, events, payments, benefitLabel, usages, rewarded] = await Promise.all(
    [
      getShop(actor.shopId),
      toCards([row]),
      repository.listItems(db(), [id]),
      repository.listEvents(db(), id),
      listOrderPayments(id),
      describeOrderBenefit(id),
      listOrderUsages(id),
      hasReceivedVoucher(row.customerId),
    ],
  );
  const hasLaundry = items.some((item) => item.unit !== "package");
  if (!card) throw new Error("Order card is missing");
  const trackingUrl = `${env().APP_ORIGIN}/t/${row.trackingCode}`;
  const message = (template: string, link: string) =>
    fillMessage(template, {
      customerName: row.customerName,
      shopName: shop.publicName,
      orderNumber: card.number,
      total: card.total,
      balanceDue: card.balanceDue,
      due: formatDateTime(row.dueAt, shop.timeZone),
      link,
      // Not promised to someone who already received it.
      voucherAmount: shop.feedbackVoucherEnabled && !rewarded ? shop.feedbackVoucherAmount : null,
    });
  return {
    ...card,
    timeZone: shop.timeZone,
    customer: { name: row.customerName, whatsapp: row.whatsapp ?? "" },
    receivedAt: row.receivedAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
    bagCount: row.bagCount,
    notes: row.notes,
    cancellation: row.cancelledAt && {
      at: row.cancelledAt.toISOString(),
      by: row.cancelledBy,
      reason: row.cancelReason ?? "",
    },
    hasLaundry,
    items: items.map(({ orderId: _orderId, ...item }) => ({
      ...item,
      quantity: Number(item.quantity),
      subtotal: item.subtotal ?? 0,
    })),
    subtotal: row.subtotal ?? 0,
    packageUse:
      usages.length > 0
        ? {
            label: [...new Set(usages.map((usage) => usage.name))].join(", "),
            kilos: sum(usages.map((usage) => Math.round(usage.quantity * 10))) / 10,
            amount: row.packageCovered ?? 0,
          }
        : null,
    benefit: row.discountAmount
      ? { label: benefitLabel ?? "Diskon", amount: row.discountAmount }
      : null,
    payments: payments.map(({ voidedAt, voidReason, paidAt, ...payment }) => ({
      ...payment,
      paidAt: paidAt.toISOString(),
      voidReason: voidedAt ? (voidReason ?? "Dibatalkan") : null,
    })),
    events: events.map((event) => ({ ...event, occurredAt: event.occurredAt.toISOString() })),
    trackingUrl,
    messages: {
      saved: message(hasLaundry ? shop.messageSaved : PACKAGE_MESSAGE, trackingUrl),
      ready: message(shop.messageReady, trackingUrl),
      completed: message(shop.messageCompleted, `${trackingUrl}/feedback`),
    },
    shop: { name: shop.publicName, whatsapp: shop.whatsapp },
  };
}

export async function listShelves(actor: ShopActor) {
  authorize(actor, "orders:read");
  const [shop, used] = await Promise.all([
    getShop(actor.shopId),
    repository.countPerShelf(db(), actor.shopId),
  ]);
  return shop.shelves.map((name) => ({ name, orderCount: used.get(name) ?? 0 }));
}

// --- Changing orders

async function lockOrder(tx: Executor, shopId: string, id: string) {
  const order = await repository.lockById(tx, shopId, id);
  if (!order) throw new AppError("NOT_FOUND", "Pesanan tidak ditemukan.");
  return order;
}

export async function changeOrderStatus(actor: ShopActor, id: string, input: ChangeStatusInput) {
  authorize(actor, "orders:advance");
  await inTransaction(actor.id, async (tx) => {
    const order = await lockOrder(tx, actor.shopId, id);
    assertCanMove(order, input);
    await repository.saveStatus(tx, {
      shopId: actor.shopId,
      id,
      status: input.to,
      shelf: input.shelf,
      changedBy: actor.id,
    });
    await recordActivity(tx, actor, {
      action: "status_changed",
      subjectId: id,
      details: { status: input.to },
    });
  });
}

/** Each order stands alone: one that cannot move does not stop the others. */
export async function changeOrderStatuses(
  actor: ShopActor,
  { ids, ...input }: ChangeStatusesInput,
) {
  authorize(actor, "orders:advance");
  const failed: { id: string; message: string }[] = [];
  for (const id of new Set(ids))
    try {
      await changeOrderStatus(actor, id, input);
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      failed.push({ id, message: error.message });
    }
  const numbers = new Map(
    (
      await repository.listNumbers(
        db(),
        failed.map((row) => row.id),
      )
    ).map((row) => [row.id, formatOrderNumber(row.orderDate, row.dailyNumber)]),
  );
  return {
    moved: new Set(ids).size - failed.length,
    failed: failed.map((row) => ({ ...row, number: numbers.get(row.id) ?? "Nota" })),
  };
}

export async function holdOrder(actor: ShopActor, id: string, reason: string) {
  authorize(actor, "orders:advance");
  await inTransaction(actor.id, async (tx) => {
    const order = await lockOrder(tx, actor.shopId, id);
    assertNotCancelled(order);
    if (order.status === "completed")
      throw new AppError("RULE_VIOLATION", "Cucian ini sudah diserahkan.");
    if (order.holdReason) throw new AppError("CONFLICT", "Pesanan ini sudah ditahan.");
    await repository.updateOrder(tx, id, { holdReason: reason });
    await recordActivity(tx, actor, { action: "order_held", subjectId: id });
  });
}

export async function releaseOrder(actor: ShopActor, id: string) {
  authorize(actor, "orders:advance");
  await inTransaction(actor.id, async (tx) => {
    const order = await lockOrder(tx, actor.shopId, id);
    if (!order.holdReason) return;
    await repository.updateOrder(tx, id, { holdReason: null });
    await recordActivity(tx, actor, { action: "order_released", subjectId: id });
  });
}

/** Takes the last payment and finishes the order together, or does neither. */
export async function handOverOrder(actor: ShopActor, { id, payment }: HandoverInput) {
  authorize(actor, "payments:receive");
  await inTransaction(actor.id, async (tx) => {
    const order = await lockOrder(tx, actor.shopId, id);
    // The same tap sent twice: the payment is stored, so the handover is too.
    if (order.status === "completed" && !order.cancelledAt) {
      const stored = await listOrderPayments(id, tx);
      if (payment && stored.some((row) => row.id === payment.id && !row.voidedAt)) return;
    }
    assertCanHandOver(order);
    if (payment) await recordPayment(tx, actor, id, payment);
    const balance = await getBalance(tx, id);
    if (balance > 0)
      throw new AppError("RULE_VIOLATION", `Masih ada sisa ${formatRupiah(balance)}. Lunasi dulu.`);
    await repository.saveStatus(tx, {
      shopId: actor.shopId,
      id,
      status: "completed",
      changedBy: actor.id,
    });
    await recordActivity(tx, actor, {
      action: "status_changed",
      subjectId: id,
      details: { status: "completed" },
    });
  });
}

/** Payments, discount, and package kilos are undone with it. Nothing is deleted. */
export async function cancelOrder(actor: ShopActor, id: string, reason: string) {
  authorize(actor, "orders:cancel");
  await inTransaction(actor.id, async (tx) => {
    const order = await lockOrder(tx, actor.shopId, id);
    if (order.cancelledAt) return;
    await assertSoldPackagesUnused(tx, id);
    await releaseBenefits(tx, id);
    await voidOrderPayments(tx, id, {
      voidedBy: actor.id,
      voidReason: `Nota dibatalkan: ${reason}`,
    });
    await repository.updateOrder(tx, id, {
      cancelledAt: new Date(),
      cancelReason: reason,
      cancelledBy: actor.id,
    });
    await recordActivity(tx, actor, { action: "order_cancelled", subjectId: id });
  });
}

// --- Public tracking page

/** For the feedback module and the tracking page. Null for unknown codes and cancelled orders. */
export async function findTrackedOrder(code: string, executor: Executor = db()) {
  return /^[\w-]{22,64}$/.test(code) ? repository.findByTrackingCode(executor, code) : undefined;
}

/** Public. Returns no name, phone number, or address of the customer. */
export async function getTracking(code: string) {
  const row = await findTrackedOrder(code);
  if (!row) return null;
  const shop = await getShop(row.shopId);
  const [packages, items, events] = await Promise.all([
    listOrderPackages({ orderId: row.id, customerId: row.customerId, timeZone: shop.timeZone }),
    repository.listItems(db(), [row.id]),
    repository.listEvents(db(), row.id),
  ]);
  const at = (status: string) => events.findLast((event) => event.status === status)?.occurredAt;
  return {
    shopId: row.shopId,
    /** For looking up this customer's own packages on the server. Never shown. */
    customerId: row.customerId,
    number: formatOrderNumber(row.orderDate, row.dailyNumber),
    status: row.status,
    stage: toTrackingStage(row.status),
    dueAt: row.dueAt,
    times: {
      received: at("received") ?? null,
      processing:
        events.findLast((e) => toTrackingStage(e.status) === "processing")?.occurredAt ?? null,
      ready: at("ready") ?? null,
      completed: at("completed") ?? null,
    },
    hasLaundry: row.hasLaundry,
    items: items.map((item) => ({
      name: item.name,
      unit: item.unit,
      quantity: Number(item.quantity),
    })),
    /** What this customer still has, and what this order took from it. */
    packages,
    total: row.total ?? 0,
    paid: row.paid ?? 0,
    balanceDue: row.balanceDue ?? 0,
    timeZone: shop.timeZone,
    shop: {
      name: shop.publicName,
      whatsapp: shop.whatsapp,
      openingHours: describeToday(shop.openingHours, new Date(), shop.timeZone),
    },
  };
}
export type Tracking = NonNullable<Awaited<ReturnType<typeof getTracking>>>;

/** For choosing a branch. Only the branches this person may open. */
export async function listShopWorkloads(actor: Employee) {
  authorize(actor, "orders:read");
  const shops = await listShops(actor);
  const counts = await repository.countRunning(
    db(),
    shops.map((shop) => shop.id),
    new Date(),
  );
  return shops.map(({ id, code, name }) => {
    const row = counts.find((count) => count.shopId === id);
    return { code, name, running: row?.running ?? 0, late: row?.late ?? 0 };
  });
}

import "server-only";
import { authorize, type ShopActor } from "@/modules/identity";
import { findVoucherByReminder, issueVoucher } from "@/modules/promotions";
import { getShop } from "@/modules/shops";
import { db, inTransaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import { addDays, type Day, dayOf, daysBetween, instantAt } from "@/shared/lib/dates";
import { type AwayListInput, DAILY_LIMIT, type RecordReminderInput } from "./contract";
import { assertCanRemind, periodChoices, reminderText, waitingFor, withStop } from "./domain";
import * as repository from "./repository";

const PAGE_SIZE = 30;
const RETURN_DAYS = 30;
/** Nobody is reminded sooner than this, unless the branch itself chose a shorter period. */
const SHORTEST_PERIOD = 30;

const startOf = (day: Day, timeZone: string) => instantAt(day, "00:00", timeZone);
const countToday = (
  executor: Parameters<typeof repository.countBetween>[0],
  actor: ShopActor,
  today: Day,
) =>
  repository.countBetween(
    executor,
    actor.shopId,
    startOf(today, actor.timeZone),
    startOf(addDays(today, 1), actor.timeZone),
  );

export async function listAwayCustomers(actor: ShopActor, input: AwayListInput) {
  authorize(actor, "customers:manage");
  const { shopId, timeZone } = actor;
  const now = new Date();
  const today = dayOf(now, timeZone);
  const shop = await getShop(shopId);
  const days = input.days ?? shop.inactiveAfterDays;
  const before = addDays(today, -days);
  const [rows, total, sentToday] = await Promise.all([
    repository.listAway(db(), shopId, {
      before,
      now,
      remindedSince: startOf(addDays(today, 1 - shop.reminderCooldownDays), timeZone),
      offset: input.cursor,
      limit: PAGE_SIZE + 1,
    }),
    repository.countAway(db(), shopId, before, now),
    countToday(db(), actor, today),
  ]);
  return {
    today,
    days,
    choices: periodChoices(shop.inactiveAfterDays),
    total,
    leftToday: Math.max(0, DAILY_LIMIT - sentToday),
    items: rows.slice(0, PAGE_SIZE).map(({ remindedAt, ...row }) => ({
      ...row,
      awayDays: daysBetween(row.lastVisitOn, today),
      waiting: waitingFor(
        remindedAt && dayOf(remindedAt, timeZone),
        shop.reminderCooldownDays,
        today,
      ),
    })),
    nextCursor: rows.length > PAGE_SIZE ? input.cursor + PAGE_SIZE : null,
  };
}

type Shop = Awaited<ReturnType<typeof getShop>>;
/** What the branch gives now, valid through the end of the last day. */
function discountOf(shop: Shop, today: Day) {
  const { reminderVoucherEnabled, reminderVoucherAmount, reminderVoucherValidDays } = shop;
  return reminderVoucherEnabled && reminderVoucherAmount && reminderVoucherValidDays
    ? {
        amount: reminderVoucherAmount,
        validDays: reminderVoucherValidDays,
        validUntil: addDays(today, reminderVoucherValidDays),
      }
    : null;
}

/** The message with and without a discount, before anything is stored. */
export async function getReminderPreview(actor: ShopActor, customerId: string) {
  authorize(actor, "customers:manage");
  const now = new Date();
  const today = dayOf(now, actor.timeZone);
  const [shop, row, usualService] = await Promise.all([
    getShop(actor.shopId),
    repository.findCandidate(db(), actor.shopId, customerId, now),
    repository.findUsualService(db(), customerId),
  ]);
  if (!row?.lastVisitOn) throw new AppError("NOT_FOUND", "Pelanggan tidak ditemukan.");
  const discount = discountOf(shop, today);
  const people = { customerName: row.name, shopName: shop.publicName };
  const { id, name, whatsapp, lastVisitOn } = row;
  return {
    customer: { id, name, whatsapp },
    orderCount: row.orderCount ?? 0,
    lastVisitOn,
    awayDays: daysBetween(lastVisitOn, today),
    usualService,
    discount: discount?.amount ?? null,
    messages: {
      plain: reminderText(shop.reminderMessage, { ...people, discount: null }),
      discount: discount && reminderText(shop.reminderMessage, { ...people, discount }),
    },
  };
}

/**
 * Stored when WhatsApp opens. Whether the message was really sent, only the cashier knows. The
 * reminder and its discount are stored together or not at all.
 */
export async function recordReminder(actor: ShopActor, input: RecordReminderInput) {
  authorize(actor, "customers:manage");
  const { shopId, timeZone } = actor;
  return inTransaction(actor.id, async (tx) => {
    await repository.lockForReminder(tx, shopId, input.customerId);
    const now = new Date();
    const today = dayOf(now, timeZone);
    const customer = await repository.findCandidate(tx, shopId, input.customerId, now);
    if (!customer) throw new AppError("NOT_FOUND", "Pelanggan tidak ditemukan.");
    const shop = await getShop(shopId, tx);
    const answer = (discount: { amount: number; validUntil: Day } | null) => ({
      whatsapp: customer.whatsapp,
      message: input.text
        ? withStop(input.text)
        : reminderText(shop.reminderMessage, {
            customerName: customer.name,
            shopName: shop.publicName,
            discount,
          }),
    });

    const stored = await repository.findReminder(tx, input.id);
    if (stored) {
      if (stored.shopId !== shopId || stored.customerId !== input.customerId)
        throw new AppError("CONFLICT", "Pengingat ini sudah tercatat. Muat ulang daftarnya.");
      const voucher = await findVoucherByReminder(input.id, tx);
      return answer(
        voucher ? { amount: voucher.amount, validUntil: dayOf(voucher.expiresAt, timeZone) } : null,
      );
    }

    assertCanRemind({
      acceptsReminders: customer.acceptsReminders,
      hasOpenOrder: customer.hasOpenOrder ?? false,
      hasPackage: customer.hasPackage,
      awayDays: customer.lastVisitOn ? daysBetween(customer.lastVisitOn, today) : null,
      minimumDays: Math.min(SHORTEST_PERIOD, shop.inactiveAfterDays),
      waiting: waitingFor(
        customer.remindedAt && dayOf(customer.remindedAt, timeZone),
        shop.reminderCooldownDays,
        today,
      ),
      sentToday: await countToday(tx, actor, today),
    });
    const discount = input.withDiscount ? discountOf(shop, today) : null;
    if (input.withDiscount && !discount)
      throw new AppError("RULE_VIOLATION", "Diskon pengingat sudah dimatikan. Pilih tanpa promo.");
    await repository.insertReminder(tx, {
      id: input.id,
      shopId,
      customerId: customer.id,
      openedAt: now,
      openedBy: actor.id,
    });
    if (discount)
      await issueVoucher(tx, {
        shopId,
        customerId: customer.id,
        source: { reminderId: input.id },
        amount: discount.amount,
        validDays: discount.validDays,
        timeZone,
      });
    return answer(discount);
  });
}

/** This month so far: who was reminded, who came back, and what they paid. */
export async function getReminderResults(actor: ShopActor) {
  authorize(actor, "reminders:manage");
  const today = dayOf(new Date(), actor.timeZone);
  const from = startOf(`${today.slice(0, 7)}-01`, actor.timeZone);
  const until = startOf(addDays(today, 1), actor.timeZone);
  const [reminded, returns] = await Promise.all([
    repository.countBetween(db(), actor.shopId, from, until),
    repository.sumReturns(db(), actor.shopId, { from, until, withinDays: RETURN_DAYS }),
  ]);
  return { reminded, ...returns };
}

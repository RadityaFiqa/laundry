import "server-only";
import {
  authorize,
  type Employee,
  newCode,
  recordActivity,
  type ShopActor,
} from "@/modules/identity";
import { db, type Executor, inTransaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import {
  type CreateShopInput,
  type FeedbackSettingsInput,
  type OpeningHours,
  type ReminderSettingsInput,
  type ShopMessagesInput,
  type ShopProfileInput,
  type ShopSettings,
  timeZoneSchema,
} from "./contract";
import { DEFAULT_HOURS, publicName } from "./domain";
import { DEFAULT_MESSAGES } from "./messages";
import * as repository from "./repository";

/**
 * For other modules only: it checks no role, because the public pages need parts of it too.
 * Pass the open transaction when there is one.
 */
export async function getShop(shopId: string, executor: Executor = db()): Promise<ShopSettings> {
  const [row, openingHours] = await Promise.all([
    repository.findById(executor, shopId),
    repository.getHours(executor, shopId),
  ]);
  if (!row) throw new AppError("NOT_FOUND", "Cabang tidak ditemukan.");
  return {
    name: row.name,
    publicName: publicName(row.businessName, row.name),
    address: row.address,
    whatsapp: row.whatsapp,
    openingHours,
    timeZone: row.timeZone,
    shelves: row.shelves,
    messageSaved: row.messageSaved ?? DEFAULT_MESSAGES.messageSaved,
    messageReady: row.messageReady ?? DEFAULT_MESSAGES.messageReady,
    messageCompleted: row.messageCompleted ?? DEFAULT_MESSAGES.messageCompleted,
    feedbackVoucherEnabled: row.feedbackVoucherEnabled,
    feedbackVoucherAmount: row.feedbackVoucherAmount,
    feedbackVoucherValidDays: row.feedbackVoucherValidDays,
    googleReviewUrl: row.googleReviewUrl,
    inactiveAfterDays: row.inactiveAfterDays,
    reminderCooldownDays: row.reminderCooldownDays,
    reminderMessage: row.reminderMessage ?? DEFAULT_MESSAGES.reminderMessage,
    reminderVoucherEnabled: row.reminderVoucherEnabled,
    reminderVoucherAmount: row.reminderVoucherAmount,
    reminderVoucherValidDays: row.reminderVoucherValidDays,
  };
}

export async function createShop(actor: Employee, input: CreateShopInput) {
  authorize(actor, "shops:manage");
  const { businessId } = actor;
  return inTransaction(actor.id, async (tx) => {
    // New branches keep the clock of the first one until the owner changes it.
    const timeZone = await repository.oldestTimeZone(tx, businessId);
    const shop = await repository.insert(tx, {
      ...input,
      businessId,
      code: newCode(6),
      timeZone: timeZoneSchema.safeParse(timeZone).data,
    });
    if (!shop) throw new AppError("CONFLICT", "Cabang dengan nama ini sudah ada.");
    await repository.copyServices(tx, businessId, shop.id);
    await repository.replaceHours(tx, shop.id, DEFAULT_HOURS);
    await recordActivity(
      tx,
      { ...actor, shopId: shop.id },
      {
        action: "shop_created",
        subjectId: shop.id,
      },
    );
    return { code: shop.code };
  });
}

export async function getShopSettings(actor: ShopActor) {
  authorize(actor, "catalog:manage");
  return getShop(actor.shopId);
}

async function save(
  actor: ShopActor,
  values: Parameters<typeof repository.update>[2],
  action: "shop_updated" | "reminder_settings_changed" = "shop_updated",
) {
  authorize(actor, "shops:manage");
  await inTransaction(actor.id, async (tx) => {
    if (
      values.name &&
      !(await repository.nameIsFree(tx, actor.businessId, values.name, actor.shopId))
    )
      throw new AppError("CONFLICT", "Cabang dengan nama ini sudah ada.");
    await repository.update(tx, actor.shopId, values);
    await recordActivity(tx, actor, { action, subjectId: actor.shopId });
  });
}

export const updateShopProfile = (actor: ShopActor, input: ShopProfileInput) => save(actor, input);
export const updateShopMessages = (actor: ShopActor, input: ShopMessagesInput) =>
  save(actor, input);
export const updateFeedbackSettings = (actor: ShopActor, input: FeedbackSettingsInput) =>
  save(actor, input);

export async function updateReminderSettings(actor: ShopActor, input: ReminderSettingsInput) {
  authorize(actor, "reminders:manage");
  return save(actor, input, "reminder_settings_changed");
}

export function getOpeningHours(actor: ShopActor) {
  return repository.getHours(db(), actor.shopId);
}

/** Orders that were already promised keep their date. */
export async function setOpeningHours(actor: ShopActor, hours: OpeningHours) {
  authorize(actor, "shops:manage");
  await inTransaction(actor.id, async (tx) => {
    await repository.replaceHours(tx, actor.shopId, hours);
    await recordActivity(tx, actor, { action: "opening_hours_changed", subjectId: actor.shopId });
  });
}

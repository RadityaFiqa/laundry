import "server-only";
import { authorize, type Employee } from "@/modules/identity";
import { db, type Executor, inTransaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import type {
  FeedbackSettingsInput,
  ShopMessagesInput,
  ShopProfileInput,
  ShopSettings,
} from "./contract";
import { DEFAULT_MESSAGES } from "./domain";
import * as repository from "./repository";

/**
 * For other modules only: it checks no role, because the public pages need parts of it too.
 * Pass the open transaction when there is one.
 */
export async function getShop(executor: Executor = db()): Promise<ShopSettings> {
  const row = await repository.findShop(executor);
  if (!row)
    throw new AppError("RULE_VIOLATION", "Data toko belum diisi. Jalankan pnpm run shop:setup.");
  const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...settings } = row;
  return {
    ...settings,
    messageSaved: settings.messageSaved ?? DEFAULT_MESSAGES.messageSaved,
    messageReady: settings.messageReady ?? DEFAULT_MESSAGES.messageReady,
    messageCompleted: settings.messageCompleted ?? DEFAULT_MESSAGES.messageCompleted,
  };
}

export async function getShopSettings(actor: Employee) {
  authorize(actor, "catalog:manage");
  return getShop();
}

async function save(actor: Employee, values: Parameters<typeof repository.updateShop>[1]) {
  authorize(actor, "catalog:manage");
  await inTransaction(actor.id, (tx) => repository.updateShop(tx, values));
}

export const updateShopProfile = (actor: Employee, input: ShopProfileInput) => save(actor, input);
export const updateShopMessages = (actor: Employee, input: ShopMessagesInput) => save(actor, input);
export const updateFeedbackSettings = (actor: Employee, input: FeedbackSettingsInput) =>
  save(actor, input);

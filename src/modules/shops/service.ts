import "server-only";
import { authorize, type Employee, newCode, type ShopActor } from "@/modules/identity";
import { db } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import type { CreateShopInput, OpeningHours } from "./contract";
import { DEFAULT_HOURS } from "./domain";
import * as repository from "./repository";

export async function createShop(actor: Employee, input: CreateShopInput) {
  authorize(actor, "shops:manage");
  return db().transaction(async (tx) => {
    const { businessId } = actor;
    const shop = await repository.insert(tx, { ...input, businessId, code: newCode(6) });
    if (!shop) throw new AppError("CONFLICT", "Cabang dengan nama ini sudah ada.");
    await repository.copyServices(tx, businessId, shop.id);
    await repository.replaceHours(tx, shop.id, DEFAULT_HOURS);
    return { code: shop.code };
  });
}

export function getOpeningHours(actor: ShopActor) {
  return repository.getHours(db(), actor.shopId);
}

/** Orders that were already promised keep their date. */
export async function setOpeningHours(actor: ShopActor, hours: OpeningHours) {
  authorize(actor, "shops:manage");
  await db().transaction((tx) => repository.replaceHours(tx, actor.shopId, hours));
}

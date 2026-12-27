import "server-only";
import { db } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import type { EmployeeRole } from "./contract";
import * as repository from "./repository";

export type Employee = { id: string; name: string; role: EmployeeRole; businessId: string };

/**
 * Someone working inside one branch. Every service that touches branch data asks for this type,
 * so forgetting to check the branch does not compile.
 */
export type ShopActor = Employee & {
  shopId: string;
  shopCode: string;
  shopName: string;
  timeZone: string;
};

export function listShops(actor: Employee) {
  return repository.listReachableShops(db(), actor);
}

/** A branch of another laundry looks exactly like one that does not exist. */
export async function enterShop(actor: Employee, code: string): Promise<ShopActor> {
  const shop = await repository.findReachableShop(db(), actor, code);
  if (!shop) throw new AppError("NOT_FOUND", "Cabang tidak ditemukan.");
  const { id, name, role, businessId } = actor;
  return {
    id,
    name,
    role,
    businessId,
    shopId: shop.id,
    shopCode: shop.code,
    shopName: shop.name,
    timeZone: shop.timeZone,
  };
}

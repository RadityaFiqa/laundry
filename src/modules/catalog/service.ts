import "server-only";
import { authorize, recordActivity, type ShopActor } from "@/modules/identity";
import { db, type Executor, inTransaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import { type Service, type ServiceInput, serviceUnitSchema } from "./contract";
import * as repository from "./repository";

/** For other modules. Includes services that are no longer sold. */
export async function findServices(shopId: string, executor: Executor = db()): Promise<Service[]> {
  const rows = await repository.listServices(executor, shopId);
  return rows.map((row) => ({ ...row, unit: serviceUnitSchema.parse(row.unit) }));
}

/** For modules that attach something to a service. Refuses services of other branches. */
export async function requireService(tx: Executor, shopId: string, id: string) {
  const service = (await findServices(shopId, tx)).find((row) => row.id === id);
  if (!service) throw new AppError("NOT_FOUND", "Layanan tidak ditemukan.");
  return service;
}

export async function listServices(actor: ShopActor) {
  authorize(actor, "orders:read");
  return findServices(actor.shopId);
}

export async function createService(actor: ShopActor, input: ServiceInput) {
  authorize(actor, "catalog:manage");
  await inTransaction(actor.id, async (tx) => {
    const id = await repository.insertService(tx, actor.businessId, input);
    await recordActivity(tx, actor, { action: "service_changed", subjectId: id });
  });
}

/**
 * The name is shared by all branches, the price is only for this one. Old orders keep the name and price that were copied into them.
 */
export async function updateService(actor: ShopActor, id: string, input: ServiceInput) {
  authorize(actor, "catalog:manage");
  await inTransaction(actor.id, async (tx) => {
    if (!(await repository.updateService(tx, actor.shopId, id, input)))
      throw new AppError("NOT_FOUND", "Layanan tidak ditemukan.");
    await recordActivity(tx, actor, { action: "service_changed", subjectId: id });
  });
}

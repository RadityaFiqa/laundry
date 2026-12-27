import "server-only";
import { authorize, type Employee } from "@/modules/identity";
import { db, type Executor, inTransaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import { type Service, type ServiceInput, serviceUnitSchema } from "./contract";
import * as repository from "./repository";

/** For other modules. Includes services that are no longer sold. */
export async function findServices(executor: Executor = db()): Promise<Service[]> {
  const rows = await repository.listServices(executor);
  return rows.map((row) => ({ ...row, unit: serviceUnitSchema.parse(row.unit) }));
}

export async function listServices(actor: Employee) {
  authorize(actor, "orders:read");
  return findServices();
}

export async function createService(actor: Employee, input: ServiceInput) {
  authorize(actor, "catalog:manage");
  await inTransaction(actor.id, (tx) => repository.insertService(tx, input));
}

/** Old orders keep the name and price that were copied into them. */
export async function updateService(actor: Employee, id: string, input: ServiceInput) {
  authorize(actor, "catalog:manage");
  await inTransaction(actor.id, async (tx) => {
    if (!(await repository.updateService(tx, id, input)))
      throw new AppError("NOT_FOUND", "Layanan tidak ditemukan.");
  });
}

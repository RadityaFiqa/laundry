import "server-only";
import { and, asc, eq } from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import { services, shopServices, shops } from "@/server/db/schema";
import type { ServiceInput } from "./contract";

/** The list belongs to the laundry. Price, turnaround, and what is sold belong to the branch. */
export function listServices(db: Executor, shopId: string) {
  return db
    .select({
      id: services.id,
      name: services.name,
      unit: services.unit,
      price: shopServices.price,
      turnaroundDays: shopServices.turnaroundDays,
      isActive: shopServices.isActive,
    })
    .from(shopServices)
    .innerJoin(services, eq(services.id, shopServices.serviceId))
    .where(eq(shopServices.shopId, shopId))
    .orderBy(asc(services.unit), asc(services.createdAt), asc(services.name));
}

/** Every branch gets the new service, for the same price. Each can change its own later. */
export async function insertService(
  db: Executor,
  businessId: string,
  { name, unit, price, turnaroundDays, isActive }: ServiceInput,
) {
  const [service] = await db
    .insert(services)
    .values({ businessId, name, unit })
    .returning({ id: services.id });
  if (!service) throw new Error("Service was not stored");
  const branches = await db
    .select({ shopId: shops.id })
    .from(shops)
    .where(eq(shops.businessId, businessId));
  await db.insert(shopServices).values(
    branches.map(({ shopId }) => ({
      businessId,
      shopId,
      serviceId: service.id,
      price,
      turnaroundDays,
      isActive,
    })),
  );
  return service.id;
}

export async function updateService(
  db: Executor,
  shopId: string,
  id: string,
  { name, unit, price, turnaroundDays, isActive }: ServiceInput,
) {
  const rows = await db
    .update(shopServices)
    .set({ price, turnaroundDays, isActive })
    .where(and(eq(shopServices.shopId, shopId), eq(shopServices.serviceId, id)))
    .returning({ serviceId: shopServices.serviceId });
  if (rows.length === 0) return false;
  await db.update(services).set({ name, unit }).where(eq(services.id, id));
  return true;
}

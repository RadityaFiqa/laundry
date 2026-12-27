import "server-only";
import { and, asc, eq, getTableColumns, ne, sql } from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import { businesses, services, shopOpeningHours, shopServices, shops } from "@/server/db/schema";
import type { OpeningHours } from "./contract";

/** Returns nothing when the business already has a branch with this name. */
export async function insert(db: Executor, row: typeof shops.$inferInsert) {
  const [created] = await db
    .insert(shops)
    .values(row)
    .onConflictDoNothing({ target: [shops.businessId, shops.name] })
    .returning();
  return created;
}

/** A new branch starts with the services and prices of the oldest one. */
export async function copyServices(db: Executor, businessId: string, toShopId: string) {
  const [oldest] = await db
    .select({ id: shops.id })
    .from(shops)
    .where(eq(shops.businessId, businessId))
    .orderBy(asc(shops.createdAt))
    .limit(1);
  if (!oldest || oldest.id === toShopId) return;
  await db.insert(shopServices).select(
    db
      .select({
        businessId: shopServices.businessId,
        shopId: shops.id,
        serviceId: shopServices.serviceId,
        price: shopServices.price,
        turnaroundDays: shopServices.turnaroundDays,
        isActive: shopServices.isActive,
        createdAt: sql<Date>`now()`.as("created_at"),
        updatedAt: sql<Date>`now()`.as("updated_at"),
      })
      .from(shopServices)
      .innerJoin(shops, eq(shops.id, toShopId))
      .innerJoin(services, eq(services.id, shopServices.serviceId))
      .where(and(eq(shopServices.shopId, oldest.id), eq(services.isActive, true))),
  );
}

export async function oldestTimeZone(db: Executor, businessId: string) {
  const [row] = await db
    .select({ timeZone: shops.timeZone })
    .from(shops)
    .where(eq(shops.businessId, businessId))
    .orderBy(asc(shops.createdAt))
    .limit(1);
  return row?.timeZone;
}

export async function findById(db: Executor, shopId: string) {
  const [row] = await db
    .select({ ...getTableColumns(shops), businessName: businesses.name })
    .from(shops)
    .innerJoin(businesses, eq(businesses.id, shops.businessId))
    .where(eq(shops.id, shopId));
  return row;
}

/** Returns false when another branch of this laundry already has the name. */
export async function nameIsFree(db: Executor, businessId: string, name: string, except: string) {
  const taken = await db.$count(
    shops,
    and(eq(shops.businessId, businessId), eq(shops.name, name), ne(shops.id, except)),
  );
  return taken === 0;
}

export async function update(
  db: Executor,
  shopId: string,
  values: Partial<typeof shops.$inferInsert>,
) {
  await db.update(shops).set(values).where(eq(shops.id, shopId));
}

export async function getHours(db: Executor, shopId: string): Promise<OpeningHours> {
  const rows = await db
    .select()
    .from(shopOpeningHours)
    .where(eq(shopOpeningHours.shopId, shopId))
    .orderBy(asc(shopOpeningHours.weekday));
  // PostgreSQL returns 08:00:00.
  return rows.map(({ weekday, opensAt, closesAt }) => ({
    weekday,
    opensAt: opensAt.slice(0, 5),
    closesAt: closesAt.slice(0, 5),
  }));
}

export async function replaceHours(db: Executor, shopId: string, hours: OpeningHours) {
  await db.delete(shopOpeningHours).where(eq(shopOpeningHours.shopId, shopId));
  await db.insert(shopOpeningHours).values(hours.map((day) => ({ shopId, ...day })));
}

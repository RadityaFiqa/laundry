import { randomBytes, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import {
  encryptSecret,
  hashPassword,
  newCode,
  newTotpSecret,
  totpFor,
} from "@/modules/identity/crypto";
import { closeDb, db } from "@/server/db/client";
import {
  businesses,
  customers,
  dailyOrderCounters,
  employeeShops,
  employees,
  orderItems,
  orderStatusEvents,
  orders,
  packages,
  payments,
  promotions,
  services,
  shopOpeningHours,
  shopServices,
  shops,
} from "@/server/db/schema";
import { addDays, dayOf } from "@/shared/lib/dates";
import { HOURS, SERVICES, SHOP } from "./shop-data";

const one = <T>(rows: T[]) => rows[0] as T;

/** Sample data for development and tests. Never run it on the shop's database. */
const STAGES = ["received", "washing", "drying", "ironing", "packing", "ready"] as const;

/** One laundry with two branches. The cashier uses two-step verification, the others do not. */
export async function seed(name = "LaundryKu", domain = "contoh.id") {
  const database = db();
  const password = randomBytes(9).toString("base64url");
  const passwordHash = await hashPassword(password);
  const secret = newTotpSecret();
  const today = dayOf(new Date(), SHOP.timeZone);
  const business = one(
    await database
      .insert(businesses)
      .values({ name, joinCode: newCode(12) })
      .returning(),
  );
  const businessId = business.id;
  const [shop, secondShop] = (await database
    .insert(shops)
    .values(
      ["Pusat", "Cabang Timur"].map((branch, index) => ({
        ...SHOP,
        businessId,
        code: newCode(6),
        name: branch,
        createdAt: new Date(Date.now() + index),
      })),
    )
    .returning()) as [typeof shops.$inferSelect, typeof shops.$inferSelect];
  await database
    .insert(shopOpeningHours)
    .values([shop, secondShop].flatMap(({ id }) => HOURS.map((day) => ({ shopId: id, ...day }))));
  const [cashier, owner, operator] = (await database
    .insert(employees)
    .values(
      (
        [
          ["Wati", "cashier", "wati"],
          ["Raka", "owner", "raka"],
          ["Joko", "operator", "joko"],
        ] as const
      ).map(([person, role, mailbox]) => ({
        businessId,
        name: person,
        role,
        email: `${mailbox}@${domain}`,
        passwordHash,
        approvedAt: new Date(),
        ...(role === "cashier" && {
          totpSecretEncrypted: encryptSecret(secret),
          totpEnabledAt: new Date(),
        }),
      })),
    )
    .returning()) as [
    typeof employees.$inferSelect,
    typeof employees.$inferSelect,
    typeof employees.$inferSelect,
  ];
  await database
    .insert(employeeShops)
    .values([cashier, operator].map(({ id }) => ({ businessId, employeeId: id, shopId: shop.id })));
  // Later rows get a later time, so lists keep this order.
  const rows = await database
    .insert(services)
    .values(
      SERVICES.map(({ name: title, unit }, index) => ({
        businessId,
        name: title,
        unit,
        createdAt: new Date(Date.now() + index),
      })),
    )
    .returning();
  const catalog = rows.map((row, index) => {
    const { price, turnaroundDays } = SERVICES[index] as (typeof SERVICES)[number];
    return { ...row, price, turnaroundDays };
  });
  await database.insert(shopServices).values(
    [shop, secondShop].flatMap(({ id }) =>
      catalog.map(({ id: serviceId, price, turnaroundDays }) => ({
        businessId,
        shopId: id,
        serviceId,
        price,
        turnaroundDays,
      })),
    ),
  );
  const service = catalog[0] as (typeof catalog)[number];
  const shopId = shop.id;
  const pack = one(
    await database
      .insert(packages)
      .values({
        shopId,
        name: "Paket 20 kilo",
        serviceId: service.id,
        quantity: "20",
        price: 140_000,
        validDays: 90,
      })
      .returning(),
  );
  const promotion = one(
    await database
      .insert(promotions)
      .values({
        shopId,
        name: "Akhir tahun",
        percentOff: 10,
        minSubtotal: 50_000,
        startsOn: addDays(today, -7),
        endsOn: addDays(today, 7),
      })
      .returning(),
  );
  const samples = [
    ["Bu Lestari", "ironing", -3, null, "3.0", 24_000, null],
    ["Rina", "washing", 20, "Noda", "4.5", 0, null],
    ["Pak Andi", "received", 40, null, "3.2", 10_000, null],
    ["Ibu Sari", "ready", -1, null, "5.0", 40_000, "B3"],
  ] as const;
  const created: { id: string; trackingCode: string; customerId: string }[] = [];
  for (const [
    index,
    [customerName, status, hours, holdReason, quantity, paid, shelf],
  ] of samples.entries()) {
    const customer = one(
      await database
        .insert(customers)
        .values({ shopId, name: customerName, whatsapp: `62811000000${index}` })
        .returning(),
    );
    const id = randomUUID();
    const trackingCode = randomBytes(17).toString("base64url").slice(0, 22);
    await database.insert(orders).values({
      shopId,
      id,
      trackingCode,
      orderDate: today,
      dailyNumber: index + 1,
      customerId: customer.id,
      status,
      dueAt: new Date(Date.now() + hours * 3_600_000),
      holdReason,
      shelf,
      createdBy: cashier.id,
    });
    await database.insert(orderItems).values({
      shopId,
      orderId: id,
      serviceId: service.id,
      itemName: service.name,
      unit: "kg",
      unitPrice: service.price,
      quantity,
    });
    const passed = STAGES.slice(0, STAGES.indexOf(status) + 1);
    await database.insert(orderStatusEvents).values(
      passed.map((stage, step) => ({
        shopId,
        orderId: id,
        status: stage,
        changedBy: cashier.id,
        occurredAt: new Date(Date.now() - (passed.length - 1 - step) * 20 * 60_000),
      })),
    );
    if (paid > 0)
      await database.insert(payments).values({
        shopId,
        id: randomUUID(),
        orderId: id,
        amount: paid,
        method: "cash",
        receivedBy: cashier.id,
      });
    created.push({ id, trackingCode, customerId: customer.id });
  }
  // Registered a while ago and never came: someone to remind.
  await database.insert(customers).values({
    shopId,
    name: "Bu Wulan",
    whatsapp: "628110000099",
    createdAt: new Date(Date.now() - 45 * 86_400_000),
  });
  await database
    .insert(dailyOrderCounters)
    .values({ shopId, orderDate: today, lastNumber: samples.length });
  return {
    email: cashier.email,
    password,
    secret,
    shop,
    secondShop,
    uri: totpFor(cashier.email, secret).toString(),
    cashier,
    owner,
    operator,
    services: catalog,
    pack,
    promotion,
    orders: created,
  };
}

/** Gives Bu Wulan one order from long ago, so there is someone to remind. */
export async function seedOldVisit({ shop, cashier, services }: Awaited<ReturnType<typeof seed>>) {
  const at = new Date(Date.now() - 84 * 86_400_000);
  const id = randomUUID();
  const [customer] = await db()
    .update(customers)
    .set({ createdAt: at })
    .where(and(eq(customers.shopId, shop.id), eq(customers.name, "Bu Wulan")))
    .returning();
  const [service] = services;
  if (!customer || !service) throw new Error("Seed the shop first.");
  const own = { shopId: shop.id, orderId: id };
  await db()
    .insert(orders)
    .values({
      id,
      shopId: shop.id,
      trackingCode: randomBytes(17).toString("base64url").slice(0, 22),
      orderDate: dayOf(at, shop.timeZone),
      dailyNumber: 1,
      customerId: customer.id,
      status: "completed",
      receivedAt: at,
      dueAt: at,
      completedAt: at,
      createdBy: cashier.id,
    });
  await db()
    .insert(orderItems)
    .values({
      ...own,
      serviceId: service.id,
      itemName: service.name,
      unit: "kg",
      unitPrice: service.price,
      quantity: "4.0",
    });
  await db()
    .insert(payments)
    .values({
      ...own,
      id: randomUUID(),
      amount: service.price * 4,
      method: "cash",
      paidAt: at,
      receivedBy: cashier.id,
    });
}

export { closeDb };

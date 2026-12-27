import { randomBytes, randomUUID } from "node:crypto";
import { encryptSecret, hashPassword, newTotpSecret, totpFor } from "@/modules/identity/crypto";
import { closeDb, db } from "@/server/db/client";
import {
  customers,
  dailyOrderCounters,
  employees,
  orderItems,
  orderStatusEvents,
  orders,
  packages,
  payments,
  promotions,
  services,
  shop,
} from "@/server/db/schema";
import { addDays, dayOf } from "@/shared/lib/dates";
import { SHOP, serviceRows } from "./shop-data";

const one = <T>(rows: T[]) => rows[0] as T;

/** Sample data for development and tests. Never run it on the shop's database. */
const STAGES = ["received", "washing", "drying", "ironing", "packing", "ready"] as const;

export async function seed() {
  const database = db();
  const password = randomBytes(9).toString("base64url");
  const secret = newTotpSecret();
  const today = dayOf(new Date(), SHOP.timeZone);
  await database.insert(shop).values(SHOP);
  const cashier = one(
    await database
      .insert(employees)
      .values({
        name: "Wati",
        role: "cashier",
        email: "wati@contoh.id",
        passwordHash: await hashPassword(password),
        totpSecretEncrypted: encryptSecret(secret),
        totpEnabledAt: new Date(),
      })
      .returning(),
  );
  // Development accounts share one password and one Authenticator key.
  const [owner, operator] = (await database
    .insert(employees)
    .values(
      (
        [
          ["Raka", "owner", "raka@contoh.id"],
          ["Joko", "operator", "joko@contoh.id"],
        ] as const
      ).map(([name, role, email]) => ({
        name,
        role,
        email,
        passwordHash: cashier.passwordHash,
        totpSecretEncrypted: encryptSecret(secret),
        totpEnabledAt: new Date(),
      })),
    )
    .returning()) as [typeof cashier, typeof cashier];
  const catalog = await database.insert(services).values(serviceRows()).returning();
  const service = catalog[0] as (typeof catalog)[number];
  const pack = one(
    await database
      .insert(packages)
      .values({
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
    [name, status, hours, holdReason, quantity, paid, shelf],
  ] of samples.entries()) {
    const customer = one(
      await database
        .insert(customers)
        .values({ name, whatsapp: `62811000000${index}` })
        .returning(),
    );
    const id = randomUUID();
    const trackingCode = randomBytes(17).toString("base64url").slice(0, 22);
    await database.insert(orders).values({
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
        orderId: id,
        status: stage,
        changedBy: cashier.id,
        occurredAt: new Date(Date.now() - (passed.length - 1 - step) * 20 * 60_000),
      })),
    );
    if (paid > 0)
      await database.insert(payments).values({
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
    name: "Bu Wulan",
    whatsapp: "628110000099",
    createdAt: new Date(Date.now() - 45 * 86_400_000),
  });
  await database
    .insert(dailyOrderCounters)
    .values({ orderDate: today, lastNumber: samples.length });
  return {
    email: cashier.email,
    password,
    secret,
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

export { closeDb };

import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { Client } from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";
import { listShops } from "@/modules/identity";
import { createOrder, getOrder, getTracking } from "@/modules/orders";
import { getOpeningHours } from "@/modules/shops";
import { closeDb } from "@/server/db/client";
import { migrateUpTo, readFigures, rehearse } from "../../scripts/rehearsal";
import { cash } from "./helpers";

/** The migrations that existed when phase 1 ended. */
const PHASE_1 = 8;
const base = process.env.DATABASE_URL ?? "";
const name = `${process.env.TEST_DATABASE_TEMPLATE}_${randomBytes(4).toString("hex")}`;
const url = new URL(base);
url.pathname = `/${name}`;
let client: Client;

beforeAll(async () => {
  const admin = new Client({ connectionString: base });
  await admin.connect();
  await admin.query(`create database ${name}`);
  await admin.end();
  client = new Client({ connectionString: url.href });
  await client.connect();
  await migrateUpTo(client, PHASE_1);
  await client.query(
    "create schema drizzle; create table drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)",
  );
  for (const { hash, folderMillis } of readMigrationFiles({
    migrationsFolder: "./drizzle",
  }).slice(0, PHASE_1))
    await client.query(
      "insert into drizzle.__drizzle_migrations (hash, created_at) values ($1, $2)",
      [hash, folderMillis],
    );
  await client.query(readFileSync("tests/integration/one-shop.sql", "utf8"));
}, 60_000);
afterAll(async () => {
  await client.end();
  await closeDb();
});

it("rehearses on a copy: every number is the same and the source is untouched", async () => {
  const start = await readFigures(client);
  const { before, after, waiting } = await rehearse(url.href);
  expect(waiting).toBeGreaterThan(0);
  expect(before).toEqual(start);
  expect(after).toEqual(before);
  expect(before).toMatchObject({
    "Jumlah nota": "4",
    "Total pembayaran": "150000",
    Piutang: "17000",
    "Sisa stok": "Deterjen 7.50",
    "Sisa kuota": "16.8",
    "Voucher belum dipakai": "1",
  });
  expect((await client.query("select to_regclass('public.shops') as shops")).rows[0]).toEqual({
    shops: null,
  });
}, 60_000);

it("turns the shop into a laundry with one branch that simply goes on", async () => {
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const { migrate } = await import("drizzle-orm/node-postgres/migrator");
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  // From here on the app itself works on the migrated database.
  await closeDb();
  process.env.DATABASE_URL = url.href;

  const { rows: people } = await client.query(
    "select id, name, role, business_id from employees order by id",
  );
  const [owner, cashier, operator] = people.map((row) => ({
    id: row.id as string,
    name: row.name as string,
    role: row.role as "owner" | "cashier" | "operator",
    businessId: row.business_id as string,
  }));
  if (!owner || !cashier || !operator) throw new Error("Employees are missing");
  const [shop, ...others] = await listShops(owner);
  if (!shop) throw new Error("The branch is missing");
  expect(others).toEqual([]);
  expect(shop.name).toBe("Laundry Lama");
  for (const person of [cashier, operator]) expect(await listShops(person)).toHaveLength(1);

  // Tracking links, order numbers, and the ids inside label QR codes still work.
  const tracked = await getTracking("aaaaaaaaaaaaaaaaaaaaa3");
  expect(tracked).toMatchObject({ number: "0112-003", balanceDue: 17_000 });
  const actor = {
    ...cashier,
    shopId: shop.id,
    shopCode: shop.code,
    shopName: shop.name,
    timeZone: shop.timeZone,
  };
  const labelled = await getOrder(actor, "00000000-0000-4000-8000-000000000052");
  expect(labelled).toMatchObject({ number: "0112-002", total: 0 });
  expect((await getOpeningHours(actor)).map((day) => day.weekday)).toEqual([1, 2, 3, 4, 5, 6]);

  const { rows } = await client.query<{ id: string }>(
    "select id from vouchers where redeemed_order_id is null",
  );
  const order = await createOrder(actor, {
    id: randomUUID(),
    customerId: "00000000-0000-4000-8000-000000000011",
    items: [{ kind: "service", id: "00000000-0000-4000-8000-000000000021", quantity: 2 }],
    benefit: { kind: "voucher", id: rows[0]?.id ?? "" },
    usePackages: false,
    expectedQuota: 0,
    dueOn: null,
    bagCount: 1,
    notes: null,
    payment: cash(11_000),
    expectedTotal: 11_000,
  });
  expect(order.balanceDue).toBe(0);
}, 60_000);

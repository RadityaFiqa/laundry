import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import {
  approveEmployee,
  createPasswordLink,
  type Employee,
  enterShop,
  getTeam,
  listShops,
} from "@/modules/identity";
import { changeOrderStatus, getOrderBoard } from "@/modules/orders";
import { createShop, getOpeningHours, setOpeningHours } from "@/modules/shops";
import { closeDb, db } from "@/server/db/client";
import { customers, orders, shopServices } from "@/server/db/schema";
import { seed } from "../../scripts/seed-data";
import { resetDatabase } from "./reset";

type Seeded = Awaited<ReturnType<typeof seed>>;
let ours: Seeded;
let theirs: Seeded;
const as = ({ id, name, role, businessId }: Seeded["owner"]): Employee => ({
  id,
  name,
  role,
  businessId,
});

beforeAll(async () => {
  await resetDatabase();
  ours = await seed("LaundryKu", "contoh.id");
  theirs = await seed("Bersih Jaya", "bersih.id");
});
afterAll(closeDb);

it("hides every branch of another laundry, even from its owner", async () => {
  await expect(enterShop(as(ours.owner), theirs.shop.code)).rejects.toMatchObject({
    code: "NOT_FOUND",
  });
  expect((await listShops(as(ours.owner))).map((s) => s.id).sort()).toEqual(
    [ours.shop.id, ours.secondShop.id].sort(),
  );
});

it("keeps cashiers in their own branches", async () => {
  expect(await listShops(as(ours.cashier))).toHaveLength(1);
  await expect(enterShop(as(ours.cashier), ours.secondShop.code)).rejects.toMatchObject({
    code: "NOT_FOUND",
  });
});

it("never mixes orders between branches or laundries", async () => {
  const main = await enterShop(as(ours.owner), ours.shop.code);
  const second = await enterShop(as(ours.owner), ours.secondShop.code);
  const ourIds = ours.orders.map((o) => o.id).sort();
  expect((await getOrderBoard(main)).orders.map((o) => o.id).sort()).toEqual(ourIds);
  expect((await getOrderBoard(second)).orders).toEqual([]);
  // Knowing the id is not enough.
  const foreign = theirs.orders[2]?.id ?? "";
  for (const [actor, id] of [
    [main, foreign],
    [second, ourIds[0] ?? ""],
  ] as const)
    await expect(
      changeOrderStatus(actor, id, { from: "received", to: "washing" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
});

it("stops owners from managing people of another laundry", async () => {
  const owner = as(ours.owner);
  const { members } = await getTeam(owner);
  expect(members.map((m) => m.email).sort()).toEqual([
    "joko@contoh.id",
    "raka@contoh.id",
    "wati@contoh.id",
  ]);
  await expect(createPasswordLink(owner, theirs.cashier.id)).rejects.toMatchObject({
    code: "NOT_FOUND",
  });
  await expect(
    approveEmployee(owner, { id: theirs.cashier.id, role: "cashier", shopIds: [ours.shop.id] }),
  ).rejects.toMatchObject({ code: "CONFLICT" });
});

it("refuses rows that point to another branch, whatever the code does", async () => {
  const [foreign] = await db().select().from(customers).where(sql`shop_id = ${theirs.shop.id}`);
  const id = crypto.randomUUID();
  await expect(
    db()
      .insert(orders)
      .values({
        id,
        shopId: ours.shop.id,
        customerId: foreign?.id ?? "",
        orderDate: "2026-12-28",
        dailyNumber: 900,
        trackingCode: id.replaceAll("-", "").slice(0, 22),
        dueAt: new Date(),
        createdBy: ours.owner.id,
      }),
  ).rejects.toMatchObject({
    cause: expect.objectContaining({ constraint: "orders_customer_id_fkey" }),
  });
});

it("gives a new branch its own copy of the prices", async () => {
  const input = { name: "Cabang Barat", whatsapp: "6281100000000", address: null };
  const { code } = await createShop(as(ours.owner), input);
  const branch = await enterShop(as(ours.owner), code);
  const rows = await db().select().from(shopServices).where(sql`shop_id = ${branch.shopId}`);
  expect(rows.map((r) => r.price).sort((a, b) => a - b)).toEqual(
    ours.services.map((service) => service.price).sort((a, b) => a - b),
  );
  await expect(createShop(as(ours.owner), input)).rejects.toMatchObject({ code: "CONFLICT" });
  await expect(createShop(as(ours.cashier), { ...input, name: "Lain" })).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
});

it("keeps opening hours per branch, and only owners change them", async () => {
  const main = await enterShop(as(ours.owner), ours.shop.code);
  const second = await enterShop(as(ours.owner), ours.secondShop.code);
  const hours = [
    { weekday: 1, opensAt: "07:30", closesAt: "21:00" },
    { weekday: 6, opensAt: "08:00", closesAt: "13:00" },
  ];
  await setOpeningHours(main, hours);
  expect(await getOpeningHours(main)).toEqual(hours);
  expect(await getOpeningHours(second)).toHaveLength(7);
  const cashier = await enterShop(as(ours.cashier), ours.shop.code);
  await expect(setOpeningHours(cashier, hours)).rejects.toMatchObject({ code: "FORBIDDEN" });
});

/** Fails when someone adds a table and forgets to say who owns its rows. */
it("ties every table to a branch, a laundry, or a parent row", async () => {
  const { rows } = await db().execute<{ name: string }>(sql`
    select t.table_name as name from information_schema.tables t
    where t.table_schema = 'public' and t.table_type = 'BASE TABLE' and not exists (
      select 1 from information_schema.columns c
      where c.table_schema = 'public' and c.table_name = t.table_name
        and c.column_name in ('shop_id', 'business_id'))
    order by 1`);
  expect(rows.map((r) => r.name)).toEqual([
    "businesses",
    "change_logs", // the audit log of every table
    "password_resets", // through employees
    "recovery_codes", // through employees
    "sessions", // through employees
  ]);
});

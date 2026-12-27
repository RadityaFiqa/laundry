import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { Employee } from "@/modules/identity";
import { closeDb, db } from "@/server/db/client";
import { appRouter } from "@/server/trpc/root";
import { seed } from "../../scripts/seed-data";
import { resetDatabase } from "./reset";

const signedIn = vi.hoisted(() => ({ employee: undefined as Employee | undefined }));
vi.mock("@/server/http/session", () => ({ requireEmployee: async () => signedIn.employee }));

type Seeded = Awaited<ReturnType<typeof seed>>;
let ours: Seeded;
let theirs: Seeded;
beforeAll(async () => {
  await resetDatabase();
  ours = await seed("LaundryKu", "contoh.id");
  theirs = await seed("Bersih Jaya", "bersih.id");
});
afterAll(closeDb);

/** These are about a person or a whole laundry, or public. Everything else must name a branch. */
const WITHOUT_BRANCH = [
  /^auth\./,
  /^employees\./,
  /^feedback\.submit$/,
  /^orders\.shops$/,
  /^reports\.allShops$/,
  /^shops\.(list|create)$/,
];
const paths = Object.keys(appRouter._def.procedures);
const branchPaths = paths.filter((path) => !WITHOUT_BRANCH.some((rule) => rule.test(path)));

async function call(who: Seeded["owner"], path: string, input: unknown) {
  signedIn.employee = who;
  const [group = "", name = ""] = path.split(".");
  const caller = appRouter.createCaller({}) as unknown as Record<
    string,
    Record<string, (input: unknown) => Promise<unknown>>
  >;
  return caller[group]?.[name]?.(input);
}

/** Every row of one laundry, to see that nothing moved. */
async function rowsOf(business: Seeded) {
  const { rows: tables } = await db().execute<{ name: string; column: string }>(sql`
    select table_name as name, min(column_name) as column from information_schema.columns
    where table_schema = 'public' and column_name in ('shop_id', 'business_id')
      and table_name in (select tablename from pg_tables where schemaname = 'public')
      and table_name <> 'change_logs'
    group by table_name order by table_name`);
  const found: unknown[] = [];
  for (const { name, column } of tables) {
    const ids =
      column === "shop_id"
        ? [business.shop.id, business.secondShop.id]
        : [business.shop.businessId, business.shop.businessId];
    const { rows } = await db().execute(
      sql`select to_jsonb(t) as row from ${sql.identifier(name)} t
          where ${sql.identifier(column)} in (${ids[0]}, ${ids[1]}) order by 1`,
    );
    found.push([name, rows]);
  }
  return JSON.stringify(found);
}

it("covers a realistic number of procedures", () => {
  expect(branchPaths.length).toBeGreaterThan(35);
});

it("answers 'not found' in every procedure for a branch someone may not open", async () => {
  const before = await rowsOf(theirs);
  const attempts = [
    { who: ours.owner, shop: theirs.shop.code },
    { who: ours.cashier, shop: theirs.shop.code },
    { who: ours.operator, shop: theirs.shop.code },
    { who: ours.cashier, shop: ours.secondShop.code },
    { who: ours.operator, shop: ours.secondShop.code },
    { who: ours.owner, shop: "tidakada" },
  ];
  for (const path of branchPaths)
    for (const { who, shop } of attempts)
      await expect(call(who, path, { shop }), `${path} as ${who.role}`).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
  expect(await rowsOf(theirs)).toBe(before);
});

it("never touches a foreign row through its id, from inside one's own branch", async () => {
  const [order] = theirs.orders;
  const { rows: payments } = await db().execute<{ id: string }>(
    sql`select id from payments where shop_id = ${theirs.shop.id}`,
  );
  const id = order?.id ?? "";
  const customerId = order?.customerId ?? "";
  const serviceId = theirs.services[0]?.id ?? "";
  const payment = { id: crypto.randomUUID(), method: "cash", amount: 1000 };
  const wash = {
    items: [{ kind: "service", id: ours.services[0]?.id, quantity: 1 }],
    benefit: null,
  };
  const newOrder = {
    id: crypto.randomUUID(),
    dueOn: null,
    bagCount: 1,
    notes: null,
    payment: null,
    expectedTotal: 8_000,
    expectedQuota: 0,
  };
  const promotion = {
    name: "X",
    percentOff: 5,
    amountOff: null,
    minSubtotal: 0,
    serviceId: null,
    startsOn: "2026-01-01",
    endsOn: null,
    isActive: true,
    showOnTracking: true,
  };
  const pack = {
    name: "X",
    serviceId,
    quantity: 5,
    price: 1,
    validDays: 5,
    isActive: true,
    showOnTracking: true,
  };
  const soap = { name: "Sabun", unit: "liter", lowStockThreshold: 1, isActive: true };
  await call(theirs.owner, "supplies.save", { shop: theirs.shop.code, id: null, ...soap });
  const [supply] = (await call(theirs.owner, "supplies.list", {
    shop: theirs.shop.code,
  })) as { id: string }[];
  await call(theirs.owner, "orders.create", {
    ...newOrder,
    shop: theirs.shop.code,
    customerId,
    benefit: null,
    items: [{ kind: "package", id: theirs.pack.id, quantity: 1 }],
    usePackages: false,
    expectedTotal: 140_000,
    payment: { ...payment, id: crypto.randomUUID(), amount: 140_000 },
  });
  const holders = (await call(theirs.owner, "packages.holders", {
    shop: theirs.shop.code,
  })) as { items: { id: string }[] };
  const [held] = holders.items;
  const attempts: [string, object][] = [
    ["orders.detail", { id }],
    ["orders.changeStatus", { id, from: "ironing", to: "packing" }],
    ["orders.hold", { id, reason: "Iseng" }],
    ["orders.release", { id: theirs.orders[1]?.id }],
    ["orders.handOver", { id, payment: null }],
    ["orders.cancel", { id, reason: "Iseng" }],
    ["orders.quote", { ...wash, customerId }],
    ["orders.create", { ...wash, ...newOrder, id: crypto.randomUUID(), customerId }],
    [
      "orders.create",
      {
        ...newOrder,
        id: crypto.randomUUID(),
        customerId: ours.orders[0]?.customerId,
        benefit: null,
        items: [{ kind: "service", id: serviceId, quantity: 1 }],
      },
    ],
    [
      "orders.quote",
      {
        ...wash,
        customerId: ours.orders[0]?.customerId,
        benefit: { kind: "promotion", id: theirs.promotion.id },
      },
    ],
    ["payments.receive", { orderId: id, payment }],
    ["payments.void", { id: payments[0]?.id, reason: "Iseng" }],
    ["customers.detail", { id: customerId }],
    [
      "customers.update",
      { id: customerId, name: "X", whatsapp: "081200000001", notes: null, acceptsReminders: true },
    ],
    ["customers.erase", { id: customerId }],
    ["customers.usablePackages", { id: customerId }],
    ["packages.owned", { id: held?.id }],
    ["reminders.preview", { customerId }],
    ["reminders.record", { id: crypto.randomUUID(), customerId, withDiscount: false, text: null }],
    [
      "catalog.update",
      { id: serviceId, name: "X", unit: "kg", price: 1, turnaroundDays: 1, isActive: true },
    ],
    ["promotions.savePromotion", { id: theirs.promotion.id, promotion }],
    [
      "packages.save",
      { id: theirs.pack.id, package: { ...pack, serviceId: ours.services[0]?.id } },
    ],
    ["packages.save", { id: null, package: pack }],
    ["promotions.savePromotion", { id: null, promotion: { ...promotion, serviceId } }],
    ["supplies.save", { id: supply?.id, ...soap }],
    ["supplies.count", { counts: [{ id: supply?.id, onHand: 1 }] }],
    [
      "expenses.record",
      {
        id: crypto.randomUUID(),
        category: "supplies",
        amount: 1000,
        spentOn: "2026-01-01",
        method: "cash",
        notes: "",
        purchase: { id: supply?.id, quantity: 1 },
      },
    ],
  ];
  const before = await rowsOf(theirs);
  for (const [path, input] of attempts) {
    expect(branchPaths).toContain(path);
    const refusal = await call(ours.owner, path, { shop: ours.shop.code, ...input }).then(
      (value) => ({ code: `ACCEPTED ${JSON.stringify(value)}` }),
      (error: { code: string }) => error,
    );
    expect(
      ["NOT_FOUND", "UNPROCESSABLE_CONTENT", "CONFLICT", "BAD_REQUEST"],
      `${path}: ${JSON.stringify(refusal)}`,
    ).toContain(refusal.code);
  }
  // A mix of own and foreign orders moves only the own ones.
  await call(ours.owner, "orders.changeStatuses", {
    shop: ours.shop.code,
    ids: [id],
    from: "ironing",
    to: "packing",
  }).catch(() => {});
  expect(await rowsOf(theirs)).toBe(before);
});

it("keeps cashiers and washing staff out of what only owners may do", async () => {
  const ownerOnly = ["reports.allShops", "employees.team", "employees.recentChanges"];
  for (const path of ownerOnly)
    for (const who of [ours.cashier, ours.operator])
      await expect(call(who, path, { from: "2026-12-01", to: "2026-12-02" })).rejects.toMatchObject(
        { code: "FORBIDDEN" },
      );
  expect(await call(ours.owner, "orders.shops", undefined)).toHaveLength(2);
  expect(await call(ours.cashier, "orders.shops", undefined)).toMatchObject([
    { name: "Pusat", running: 4, late: 1 },
  ]);
  const all = (await call(ours.owner, "reports.allShops", {
    from: "2026-01-01",
    to: "2026-12-31",
  }).catch((error) => error)) as { shops?: unknown[] };
  expect(all.shops ?? []).toHaveLength(2);
});

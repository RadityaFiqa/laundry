import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { completeLogin, type Employee, getSession, startLogin } from "@/modules/identity";
import { totpFor } from "@/modules/identity/crypto";
import { changeOrderStatus, getOrderBoard, getTracking } from "@/modules/orders";
import { orderBoardSchema } from "@/modules/orders/contract";
import { closeDb, db } from "@/server/db/client";
import { employees, orderStatusEvents } from "@/server/db/schema";
import { freshSeed } from "./helpers";

let data: Awaited<ReturnType<typeof freshSeed>>;
let actor: Employee;
const code = (offset = 0) =>
  totpFor(data.email, data.secret).generate({ timestamp: Date.now() + offset * 30_000 });
const login = () => startLogin({ email: data.email, password: data.password });
const order = (index: number) => data.orders[index] as (typeof data.orders)[number];

beforeAll(async () => {
  data = await freshSeed();
  actor = { id: data.cashier.id, name: "Wati", role: "cashier" };
});
afterAll(closeDb);

it("needs both steps before a session counts as verified", async () => {
  const pending = await login();
  expect((await getSession(pending.token))?.step).toBe("verify");
  const full = await completeLogin(pending.token, { code: code() });
  expect((await getSession(full.token))?.step).toBe("ready");
  expect(await getSession(pending.token)).toBeNull();
});

it("accepts a code only once, even in parallel", async () => {
  const fresh = code(1);
  const sessions = await Promise.all([login(), login(), login()]);
  const results = await Promise.allSettled(
    sessions.map((s) => completeLogin(s.token, { code: fresh })),
  );
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
});

it("locks the account after five wrong passwords", async () => {
  await db()
    .update(employees)
    .set({ failedLoginAttempts: 0, lockedUntil: null })
    .where(eq(employees.id, actor.id));
  for (let i = 0; i < 5; i++)
    await expect(startLogin({ email: data.email, password: "salah" })).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
  await expect(login()).rejects.toMatchObject({ code: "LOCKED" });
});

it("returns a board that matches the contract, with the balance from the database", async () => {
  const board = orderBoardSchema.parse(await getOrderBoard(actor));
  expect(board.orders).toHaveLength(4);
  expect(board.orders.find((o) => o.customerName === "Pak Andi")).toMatchObject({
    total: 25_600,
    balanceDue: 15_600,
  });
});

it("lets one of ten simultaneous status changes through and records one event", async () => {
  const { id } = order(2);
  const results = await Promise.allSettled(
    Array.from({ length: 10 }, () =>
      changeOrderStatus(actor, id, { from: "received", to: "washing" }),
    ),
  );
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  const events = await db()
    .select()
    .from(orderStatusEvents)
    .where(eq(orderStatusEvents.orderId, id));
  expect(events.filter((e) => e.status === "washing")).toHaveLength(1);
});

it("shows customers a stage but no personal data", async () => {
  const tracking = await getTracking(order(0).trackingCode);
  expect(tracking).toMatchObject({ stage: "processing", balanceDue: 0 });
  expect(JSON.stringify(tracking)).not.toContain("Lestari");
  expect(await getTracking("unknown")).toBeNull();
});

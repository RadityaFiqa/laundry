import { desc, eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, expect, it } from "vitest";
import {
  changePassword,
  changeRole,
  completeLogin,
  createEmployee,
  type Employee,
  enableTwoFactor,
  getSession,
  getTwoFactorSetup,
  listEmployees,
  listRecentChanges,
  recoverLogin,
  resetPassword,
  resetTwoFactor,
  setEmployeeActive,
  startLogin,
} from "@/modules/identity";
import { createFirstOwner } from "@/modules/identity/bootstrap";
import { totpFor } from "@/modules/identity/crypto";
import { closeDb, db } from "@/server/db/client";
import { activityLogs, changeLogs, customers, employees } from "@/server/db/schema";
import { freshSeed, fulfilled } from "./helpers";

let data: Awaited<ReturnType<typeof freshSeed>>;
let owner: Employee;
let cashier: Employee;
const as = ({ id, name, role }: Employee): Employee => ({ id, name, role });
const codeFor = (email: string, secret: string, offset = 0) =>
  totpFor(email, secret).generate({ timestamp: Date.now() + offset * 30_000 });

beforeEach(async () => {
  data = await freshSeed();
  owner = as(data.owner);
  cashier = as(data.cashier);
});
afterAll(closeDb);

async function newEmployee(email = "sari@contoh.id") {
  const { temporaryPassword } = await createEmployee(owner, {
    name: "Sari",
    email,
    role: "cashier",
  });
  return { email, password: temporaryPassword };
}

async function signInFirstTime(account: { email: string; password: string }) {
  const { token } = await startLogin(account);
  const { secret } = await getTwoFactorSetup(token);
  const enabled = await enableTwoFactor(token, { code: codeFor(account.email, secret) });
  return { ...enabled, secret, pendingToken: token };
}

it("opens the shop only after two-factor setup and a new password", async () => {
  const account = await newEmployee();
  const pending = await startLogin(account);
  expect((await getSession(pending.token))?.step).toBe("setup");
  await expect(completeLogin(pending.token, { code: "123456" })).rejects.toMatchObject({
    code: "UNAUTHENTICATED",
  });

  const enabled = await signInFirstTime(account);
  expect(enabled.recoveryCodes).toHaveLength(10);
  expect((await getSession(enabled.token))?.step).toBe("password");
  expect(await getSession(enabled.pendingToken)).toBeNull();

  await expect(changePassword(enabled.token, { password: account.password })).rejects.toMatchObject(
    { code: "RULE_VIOLATION" },
  );
  const ready = await changePassword(enabled.token, { password: "sandi-baru-sari" });
  expect((await getSession(ready.token))?.step).toBe("ready");
  expect(await getSession(enabled.token)).toBeNull();
  await expect(startLogin(account)).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
});

it("never lets a password alone replace an active authenticator", async () => {
  const { token } = await startLogin(data);
  expect(await getSession(token)).toMatchObject({ step: "verify", canSetUpTwoFactor: false });
  await expect(getTwoFactorSetup(token)).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
});

it("makes a secret from an earlier sign-in worthless", async () => {
  const account = await newEmployee();
  const first = await startLogin(account);
  const seenByOther = await getTwoFactorSetup(first.token);
  const second = await startLogin(account);
  expect((await getTwoFactorSetup(second.token)).secret).not.toBe(seenByOther.secret);
  await expect(
    enableTwoFactor(first.token, { code: codeFor(account.email, seenByOther.secret) }),
  ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
});

it("accepts a recovery code once, even in parallel, and then allows a new phone", async () => {
  const account = await newEmployee();
  const { recoveryCodes, secret } = await signInFirstTime(account);
  const code = recoveryCodes[0] as string;
  const sessions = [
    await startLogin(account),
    await startLogin(account),
    await startLogin(account),
  ];
  const results = await Promise.allSettled(sessions.map((s) => recoverLogin(s.token, { code })));
  expect(fulfilled(results)).toBe(1);
  const winner = results.find((r) => r.status === "fulfilled");
  if (winner?.status !== "fulfilled") throw new Error("unreachable");
  expect(winner.value.remainingCodes).toBe(9);

  const setup = await getTwoFactorSetup(winner.value.token);
  expect(setup.secret).not.toBe(secret);
  const again = await enableTwoFactor(winner.value.token, {
    code: codeFor(account.email, setup.secret),
  });
  const { token } = await startLogin(account);
  await expect(recoverLogin(token, { code: recoveryCodes[1] as string })).rejects.toMatchObject({
    code: "INVALID_CREDENTIALS",
  });
  expect(again.recoveryCodes).not.toContain(code);
});

it("locks the account after five wrong recovery codes", async () => {
  const { token } = await startLogin(data);
  for (let i = 0; i < 5; i++)
    await expect(recoverLogin(token, { code: "ABCDEFGHJK" })).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
  await expect(recoverLogin(token, { code: "ABCDEFGHJK" })).rejects.toMatchObject({
    code: "LOCKED",
  });
});

it("refuses everyone but the owner, in every procedure", async () => {
  for (const actor of [cashier, as(data.operator)])
    for (const call of [
      () => listEmployees(actor),
      () => listRecentChanges(actor),
      () => createEmployee(actor, { name: "X", email: "x@contoh.id", role: "owner" }),
      () => changeRole(actor, owner.id, "cashier"),
      () => setEmployeeActive(actor, owner.id, false),
      () => resetPassword(actor, owner.id),
      () => resetTwoFactor(actor, owner.id),
    ])
      await expect(call()).rejects.toMatchObject({ code: "FORBIDDEN" });
});

it("ends every session when an account changes", async () => {
  const signIn = async (offset: number) => {
    const { token } = await startLogin(data);
    return completeLogin(token, { code: codeFor(data.email, data.secret, offset) });
  };
  const first = await signIn(0);
  await changeRole(owner, cashier.id, "operator");
  expect(await getSession(first.token)).toBeNull();

  const second = await signIn(1);
  await setEmployeeActive(owner, cashier.id, false);
  expect(await getSession(second.token)).toBeNull();
  await expect(startLogin(data)).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });

  await setEmployeeActive(owner, cashier.id, true);
  const { temporaryPassword } = await resetPassword(owner, cashier.id);
  await expect(startLogin(data)).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  await resetTwoFactor(owner, cashier.id);
  const { token } = await startLogin({ email: data.email, password: temporaryPassword });
  expect((await getSession(token))?.step).toBe("setup");
});

it("always keeps one active owner", async () => {
  await expect(setEmployeeActive(owner, owner.id, false)).rejects.toMatchObject({
    code: "RULE_VIOLATION",
  });
  await changeRole(owner, cashier.id, "owner");
  const second: Employee = { ...cashier, role: "owner" };
  const results = await Promise.allSettled([
    changeRole(owner, second.id, "cashier"),
    changeRole(second, owner.id, "cashier"),
  ]);
  expect(fulfilled(results)).toBe(1);
  const owners = await db().select().from(employees).where(eq(employees.role, "owner"));
  expect(owners).toHaveLength(1);
  await expect(createFirstOwner({ name: "Lain", email: "lain@contoh.id" })).rejects.toMatchObject({
    code: "RULE_VIOLATION",
  });
});

it("records account changes without passwords or codes", async () => {
  const account = await newEmployee();
  const { recoveryCodes } = await signInFirstTime(account);
  const { changes } = await listRecentChanges(owner);
  expect(changes.map((c) => c.action)).toEqual(["two_factor_enabled", "employee_created"]);
  const everything = JSON.stringify([
    await db().select().from(activityLogs),
    await db().select().from(changeLogs),
  ]);
  for (const secret of [account.password, account.email, ...recoveryCodes, "$argon2"])
    expect(everything).not.toContain(secret);
});

it("logs every data change with its author, and masks personal data", async () => {
  await changeRole(owner, cashier.id, "operator");
  const [log] = await db()
    .select()
    .from(changeLogs)
    .where(eq(changeLogs.tableName, "employees"))
    .orderBy(desc(changeLogs.id))
    .limit(1);
  expect(log).toMatchObject({
    operation: "update",
    rowId: cashier.id,
    changedColumns: ["role"],
    before: { role: "cashier" },
    after: { role: "operator" },
    changedBy: owner.id,
  });
  const customerLogs = await db()
    .select()
    .from(changeLogs)
    .where(eq(changeLogs.tableName, "customers"));
  expect(customerLogs.length).toBeGreaterThan(0);
  expect(JSON.stringify(customerLogs)).not.toContain("Lestari");
  const [customer] = await db().select().from(customers).limit(1);
  await db()
    .update(customers)
    .set({ notes: "x" })
    .where(eq(customers.id, customer?.id ?? ""));
  const [after] = await db()
    .select()
    .from(customers)
    .where(eq(customers.id, customer?.id ?? ""));
  expect(after?.updatedAt.getTime()).toBeGreaterThan(customer?.updatedAt.getTime() ?? 0);
});

it("covers every table with timestamps and the change log", async () => {
  const { rows } = await db().execute<{ name: string }>(sql`
    select t.tablename as name from pg_tables t
    where t.schemaname = 'public' and (
      (select count(*) from information_schema.columns c
        where c.table_name = t.tablename and c.column_name in ('created_at', 'updated_at')) <> 2
      or not exists (select 1 from pg_trigger g
        where g.tgrelid = t.tablename::regclass and g.tgname = 'set_updated_at')
      or (t.tablename <> 'change_logs' and not exists (select 1 from pg_trigger g
        where g.tgrelid = t.tablename::regclass and g.tgname = 'log_change')))`);
  expect(rows).toEqual([]);
});

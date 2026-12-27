import { desc, eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import {
  approveEmployee,
  changeAccess,
  changeOwnPassword,
  changePassword,
  completeLogin,
  confirmRegistration,
  createPasswordLink,
  disableTwoFactor,
  type Employee,
  enableTwoFactor,
  endSession,
  enterShop,
  getAccount,
  getJoinPage,
  getSession,
  getTeam,
  joinBusiness,
  listRecentChanges,
  listShops,
  recoverLogin,
  registerBusiness,
  rejectEmployee,
  removeUnfinished,
  replaceJoinLink,
  requestPasswordReset,
  resetTwoFactor,
  setEmployeeActive,
  setPassword,
  setRegistrationOpen,
  startLogin,
  startTwoFactor,
} from "@/modules/identity";
import { createBusiness } from "@/modules/identity/bootstrap";
import { totpFor } from "@/modules/identity/crypto";
import { getOrderBoard } from "@/modules/orders";
import { closeDb, db } from "@/server/db/client";
import {
  activityLogs,
  businesses,
  changeLogs,
  customers,
  employees,
  passwordResets,
} from "@/server/db/schema";
import { freshSeed, fulfilled } from "./helpers";

const mail = vi.hoisted(() => ({ sent: [] as { to: string; subject: string; text: string }[] }));
vi.mock("@/server/mail", () => ({
  isMailEnabled: () => true,
  sendMail: async (message: (typeof mail.sent)[number]) => void mail.sent.push(message),
}));

let data: Awaited<ReturnType<typeof freshSeed>>;
let owner: Employee;
let cashier: Employee;
const codeFor = (email: string, secret: string, offset = 0) =>
  totpFor(email, secret).generate({ timestamp: Date.now() + offset * 30_000 });
const tokenIn = (text = "") => /#(\S+)/.exec(text)?.[1] ?? "";
const lastMail = () => mail.sent.at(-1);

beforeEach(async () => {
  mail.sent.length = 0;
  data = await freshSeed();
  owner = data.as.owner;
  cashier = data.as.cashier;
});
afterAll(closeDb);

const ownerLogin = () => startLogin({ email: data.owner.email, password: data.password });
const step = async (token: string) => (await getSession(token))?.step;

const registration = {
  businessName: "Bersih Jaya",
  shop: { name: "Pusat", whatsapp: "6281234567890" },
  name: "Tono",
  email: "tono@bersih.id",
  password: "sandi awal tono",
};
const newPerson = { name: "Dina", email: "dina@contoh.id", password: "sandi awal dina" };

async function join(person = newPerson) {
  const { joinLink } = await getTeam(owner);
  await joinBusiness({ ...person, joinCode: joinLink.split("/").at(-1) ?? "" });
  const found = (await getTeam(owner)).pending.find((row) => row.email === person.email);
  return found?.id ?? "";
}

/** Turns two-step verification on for the owner, and signs in from then on with a code. */
async function withTwoFactor() {
  const { token } = await ownerLogin();
  const { secret } = await startTwoFactor(token);
  const enabled = await enableTwoFactor(token, { code: codeFor(data.owner.email, secret) });
  return { ...enabled, secret, before: token };
}

// --- Registering a laundry

it("takes a new laundry from the form into its first branch", async () => {
  await registerBusiness(registration);
  expect(lastMail()?.to).toBe(registration.email);
  await expect(startLogin(registration)).rejects.toMatchObject({ code: "RULE_VIOLATION" });

  const token = tokenIn(lastMail()?.text);
  // Whoever registered somebody else's address does not get in through them.
  await expect(confirmRegistration({ token, password: "bukan sandinya" })).rejects.toMatchObject({
    code: "INVALID_CREDENTIALS",
  });
  const opened = await confirmRegistration({ token, password: registration.password });
  const session = await getSession(opened.token);
  expect(session).toMatchObject({ step: "ready", employee: { role: "owner", name: "Tono" } });
  await expect(
    confirmRegistration({ token, password: registration.password }),
  ).rejects.toMatchObject({ code: "RULE_VIOLATION" });

  const tono = session?.employee as Employee;
  const [shop] = await listShops(tono);
  const actor = await enterShop(tono, shop?.code ?? "");
  expect(actor.shopName).toBe("Pusat");
  expect((await getOrderBoard(actor)).orders).toEqual([]);
  expect(await listShops(owner)).toHaveLength(2);
});

it("answers the same for an email that already has an account", async () => {
  const count = await db().$count(businesses);
  await registerBusiness({ ...registration, email: data.owner.email });
  expect(await db().$count(businesses)).toBe(count);
  expect(lastMail()).toMatchObject({
    to: data.owner.email,
    subject: "Anda sudah punya akun LaundryKu",
  });
});

it("makes one laundry when the form is sent several times at once", async () => {
  const count = await db().$count(businesses);
  await Promise.allSettled([1, 2, 3].map(() => registerBusiness(registration)));
  expect(await db().$count(businesses)).toBe(count + 1);
});

it("removes registrations nobody finished after a week, and nothing else", async () => {
  await registerBusiness(registration);
  const count = await db().$count(businesses);
  await removeUnfinished();
  expect(await db().$count(businesses)).toBe(count);
  await db()
    .update(businesses)
    .set({ createdAt: new Date(Date.now() - 8 * 86_400_000) });
  await removeUnfinished();
  expect(await db().$count(businesses)).toBe(count - 1);
  expect(await db().$count(employees)).toBe(3);
});

// --- Joining one

it("lets an employee in after approval, and only into the chosen branches", async () => {
  const id = await join();
  await expect(startLogin(newPerson)).rejects.toMatchObject({ code: "RULE_VIOLATION" });
  await expect(approveEmployee(owner, { id, role: "cashier", shopIds: [] })).rejects.toMatchObject({
    code: "VALIDATION",
  });
  await approveEmployee(owner, { id, role: "cashier", shopIds: [data.secondShop.id] });
  await expect(approveEmployee(owner, { id, role: "owner", shopIds: [] })).rejects.toMatchObject({
    code: "CONFLICT",
  });

  const { token } = await startLogin(newPerson);
  const dina = (await getSession(token))?.employee as Employee;
  expect((await listShops(dina)).map((shop) => shop.name)).toEqual(["Cabang Timur"]);
  await enterShop(dina, data.secondShop.code);
  await expect(enterShop(dina, data.shop.code)).rejects.toMatchObject({ code: "NOT_FOUND" });

  // Moved to the other branch: the old one is closed from the next request on.
  await changeAccess(owner, { id, role: "cashier", shopIds: [data.shop.id] });
  const moved = (await getSession(token))?.employee as Employee;
  await expect(enterShop(moved, data.secondShop.code)).rejects.toMatchObject({
    code: "NOT_FOUND",
  });
  await enterShop(moved, data.shop.code);
});

it("lets the owner close registration, replace the link, and turn people away", async () => {
  const id = await join();
  await rejectEmployee(owner, id);
  await expect(startLogin(newPerson)).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  const joinCode = (await getTeam(owner)).joinLink.split("/").at(-1) ?? "";
  await setRegistrationOpen(owner, false);
  expect(await getJoinPage(joinCode)).toMatchObject({ open: false });
  await expect(joinBusiness({ ...newPerson, joinCode })).rejects.toMatchObject({
    code: "RULE_VIOLATION",
  });
  await setRegistrationOpen(owner, true);
  await replaceJoinLink(owner);
  expect(await getJoinPage(joinCode)).toBeNull();
  await expect(joinBusiness({ ...newPerson, joinCode })).rejects.toMatchObject({
    code: "NOT_FOUND",
  });
});

// --- Password links

it("changes a password through a link once, and signs every phone out", async () => {
  const { token: session } = await ownerLogin();
  await requestPasswordReset(data.owner.email);
  const token = tokenIn(lastMail()?.text);
  const password = "kata sandi baru raka";
  const results = await Promise.allSettled([1, 2, 3].map(() => setPassword({ token, password })));
  expect(fulfilled(results)).toBe(1);
  await expect(setPassword({ token, password })).rejects.toMatchObject({ code: "RULE_VIOLATION" });
  expect(await getSession(session)).toBeNull();
  await expect(ownerLogin()).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  expect(await step((await startLogin({ email: data.owner.email, password })).token)).toBe("ready");
  const stored = JSON.stringify(await db().select().from(passwordResets));
  expect(stored).not.toContain(token);
});

it("sends at most three links an hour, refuses an old one, and says nothing about unknown emails", async () => {
  for (let i = 0; i < 5; i++) await requestPasswordReset(data.owner.email);
  await requestPasswordReset("tidak.ada@contoh.id");
  expect(mail.sent).toHaveLength(3);
  await db()
    .update(passwordResets)
    .set({ expiresAt: new Date(Date.now() - 1000) });
  await expect(
    setPassword({ token: tokenIn(lastMail()?.text), password: "kata sandi baru raka" }),
  ).rejects.toMatchObject({ code: "RULE_VIOLATION" });
});

it("lets the owner make a link for an employee, which leaves two-step verification on", async () => {
  const { link } = await createPasswordLink(owner, cashier.id);
  const password = "kata sandi baru wati";
  await setPassword({ token: tokenIn(link), password });
  expect(await startLogin({ email: data.email, password })).toMatchObject({ needsCode: true });
  await expect(createPasswordLink(owner, owner.id)).rejects.toMatchObject({
    code: "RULE_VIOLATION",
  });
});

it("asks for a new password after signing in with a temporary one", async () => {
  const { temporaryPassword } = await createBusiness(registration);
  const { token } = await startLogin({ email: registration.email, password: temporaryPassword });
  expect(await step(token)).toBe("password");
  await expect(changePassword(token, { password: temporaryPassword })).rejects.toMatchObject({
    code: "RULE_VIOLATION",
  });
  const ready = await changePassword(token, { password: "sandi tetap tono" });
  expect(await step(ready.token)).toBe("ready");
  expect(await getSession(token)).toBeNull();
});

it("shows the phones that are signed in, and signs one of them out", async () => {
  const here = await ownerLogin();
  const there = await ownerLogin();
  const { sessions } = await getAccount(here.token);
  expect(sessions).toHaveLength(2);
  const other = sessions.find((session) => !session.isCurrent);
  await endSession(here.token, other?.id ?? "");
  expect(await getSession(there.token)).toBeNull();
  expect(await step(here.token)).toBe("ready");

  await expect(
    changeOwnPassword(here.token, { current: "salah", password: "sandi pilihan raka" }),
  ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  const last = await ownerLogin();
  const renewed = await changeOwnPassword(here.token, {
    current: data.password,
    password: "sandi pilihan raka",
  });
  expect(await getSession(last.token)).toBeNull();
  expect(await step(renewed.token)).toBe("ready");
});

// --- Two-step verification

it("works in full without two-step verification", async () => {
  const login = await ownerLogin();
  expect(login.needsCode).toBe(false);
  expect(await step(login.token)).toBe("ready");
  expect(await getAccount(login.token)).toMatchObject({ twoFactorEnabled: false });
});

it("asks for a code once it is on, and accepts each recovery code once", async () => {
  const { recoveryCodes, before, token } = await withTwoFactor();
  expect(recoveryCodes).toHaveLength(10);
  expect(await getSession(before)).toBeNull();
  expect(await step(token)).toBe("ready");

  const code = recoveryCodes[0] ?? "";
  const pending = [await ownerLogin(), await ownerLogin(), await ownerLogin()];
  expect(await step(pending[0]?.token ?? "")).toBe("verify");
  const results = await Promise.allSettled(pending.map((p) => recoverLogin(p.token, { code })));
  expect(fulfilled(results)).toBe(1);
  await expect(recoverLogin((await ownerLogin()).token, { code })).rejects.toMatchObject({
    code: "INVALID_CREDENTIALS",
  });
});

it("needs a code from the newest QR to turn on", async () => {
  const { token } = await ownerLogin();
  const first = await startTwoFactor(token);
  const second = await startTwoFactor(token);
  const email = data.owner.email;
  await expect(
    enableTwoFactor(token, { code: codeFor(email, first.secret) }),
  ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  expect((await getAccount(token)).twoFactorEnabled).toBe(false);
  await enableTwoFactor(token, { code: codeFor(email, second.secret) });
});

it("turns off only with the password and a code", async () => {
  const { token, recoveryCodes } = await withTwoFactor();
  const code = recoveryCodes[1] ?? "";
  for (const input of [
    { password: "salah", code },
    { password: data.password, code: "ABCDEFGHJK" },
  ])
    await expect(disableTwoFactor(token, input)).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
  await disableTwoFactor(token, { password: data.password, code });
  expect((await ownerLogin()).needsCode).toBe(false);
});

it("lets the owner turn it off for somebody who lost their phone", async () => {
  await resetTwoFactor(owner, cashier.id);
  const login = await startLogin(data);
  expect(login.needsCode).toBe(false);
  expect(await step(login.token)).toBe("ready");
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

// --- The team

it("refuses everyone but the owner, in every procedure", async () => {
  // Some of these refuse before returning a promise.
  for (const actor of [cashier, data.as.operator])
    for (const call of [
      () => getTeam(actor),
      () => listRecentChanges(actor),
      () => approveEmployee(actor, { id: owner.id, role: "owner", shopIds: [] }),
      () => rejectEmployee(actor, owner.id),
      () => changeAccess(actor, { id: owner.id, role: "cashier", shopIds: [] }),
      () => setEmployeeActive(actor, owner.id, false),
      () => createPasswordLink(actor, owner.id),
      () => resetTwoFactor(actor, owner.id),
      () => setRegistrationOpen(actor, false),
      () => replaceJoinLink(actor),
    ])
      await expect((async () => call())()).rejects.toMatchObject({ code: "FORBIDDEN" });
});

it("applies a new role at once, and signs a deactivated account out", async () => {
  const { token: pending } = await startLogin(data);
  const { token } = await completeLogin(pending, { code: codeFor(data.email, data.secret) });
  await changeAccess(owner, { id: cashier.id, role: "operator", shopIds: [data.shop.id] });
  expect((await getSession(token))?.employee.role).toBe("operator");
  await setEmployeeActive(owner, cashier.id, false);
  expect(await getSession(token)).toBeNull();
  await expect(startLogin(data)).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  await setEmployeeActive(owner, cashier.id, true);
  expect((await startLogin(data)).needsCode).toBe(true);
});

it("always keeps one active owner", async () => {
  await expect(setEmployeeActive(owner, owner.id, false)).rejects.toMatchObject({
    code: "RULE_VIOLATION",
  });
  await changeAccess(owner, { id: cashier.id, role: "owner", shopIds: [] });
  const second: Employee = { ...cashier, role: "owner" };
  const down = { role: "cashier" as const, shopIds: [data.shop.id] };
  const results = await Promise.allSettled([
    changeAccess(owner, { id: second.id, ...down }),
    changeAccess(second, { id: owner.id, ...down }),
  ]);
  expect(fulfilled(results)).toBe(1);
  const owners = await db().select().from(employees).where(eq(employees.role, "owner"));
  expect(owners).toHaveLength(1);
});

it("records account changes without passwords, codes, or emails", async () => {
  const id = await join();
  await approveEmployee(owner, { id, role: "cashier", shopIds: [data.shop.id] });
  const { recoveryCodes } = await withTwoFactor();
  const { link } = await createPasswordLink(owner, id);
  expect((await listRecentChanges(owner)).map((change) => change.action)).toEqual([
    "password_link_created",
    "two_factor_enabled",
    "employee_approved",
  ]);
  const everything = JSON.stringify([
    await db().select().from(activityLogs),
    await db().select().from(changeLogs),
  ]);
  for (const secret of [
    newPerson.password,
    newPerson.email,
    tokenIn(link),
    ...recoveryCodes,
    "$argon2",
  ])
    expect(everything).not.toContain(secret);
});

it("logs every data change with its author, and masks personal data", async () => {
  await changeAccess(owner, { id: cashier.id, role: "operator", shopIds: [data.shop.id] });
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

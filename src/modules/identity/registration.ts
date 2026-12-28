import "server-only";
import { db, inTransaction } from "@/server/db/client";
import { env } from "@/server/env";
import { isMailEnabled, sendMail } from "@/server/mail";
import { AppError } from "@/shared/lib/app-error";
import type { Employee } from "./access";
import type {
  ConfirmRegistrationInput,
  EmployeeAccessInput,
  JoinInput,
  RegisterBusinessInput,
} from "./contract";
import { hashPassword, hashToken, newCode, verifyPassword } from "./crypto";
import { authorize, MAX_PENDING_JOINS, UNFINISHED_DAYS } from "./domain";
import { type Delivery, deadLink, mailLink, NOTHING_TO_SEND } from "./password-links";
import * as repository from "./repository";
import { openSession } from "./session-service";

const accountExists = (to: string): Delivery => ({
  delivery: sendMail({
    to,
    subject: "Anda sudah punya akun LaundryKu",
    text: `Email ini sudah terdaftar. Masuk di ${env().APP_ORIGIN}/login, atau pakai Lupa kata sandi di halaman itu.\n\nAbaikan email ini bila Anda tidak mencoba mendaftar.`,
  }),
});

/** The first branch carries the name of the laundry, and can be renamed in the settings. */
export const firstShop = (input: Pick<RegisterBusinessInput, "businessName" | "whatsapp">) => ({
  name: input.businessName,
  whatsapp: input.whatsapp,
});

/**
 * Creates a laundry with its first branch and owner. Nobody can sign in until the link in the
 * email is opened. The answer is the same for a known email. Registering again before that
 * replaces what was typed the first time, so a mistyped name or password is no dead end.
 */
export async function registerBusiness(input: RegisterBusinessInput): Promise<Delivery> {
  if (!isMailEnabled())
    throw new AppError("RULE_VIOLATION", "Pendaftaran belum dibuka. Coba lagi nanti.");
  const now = new Date();
  const passwordHash = await hashPassword(input.password);
  const owner = await inTransaction(null, async (tx) => {
    const known = await repository.findByEmail(tx, input.email);
    if (known) {
      const current = await repository.lockEmployee(tx, known.id);
      if (!current || current.approvedAt || current.role !== "owner") return null;
      const { businessId } = current;
      await repository.updateBusiness(tx, businessId, { name: input.businessName });
      await repository.updateFirstShop(tx, businessId, firstShop(input));
      await repository.updateEmployee(tx, current.id, { name: input.name, passwordHash });
      // An older email no longer opens it with the password that was replaced.
      await repository.consumeLinksOf(tx, current.id, now);
      return { ...current, name: input.name };
    }
    const business = await repository.insertBusiness(tx, {
      name: input.businessName,
      joinCode: newCode(12),
    });
    const created = await repository.insertEmployee(tx, {
      businessId: business.id,
      name: input.name,
      email: input.email,
      passwordHash,
      role: "owner",
    });
    // Two forms with the same new email at once: the other one won.
    if (!created) throw new AppError("CONFLICT", "Coba kirim sekali lagi.");
    await repository.insertFirstShop(tx, {
      ...firstShop(input),
      businessId: business.id,
      code: newCode(6),
    });
    return created;
  });
  if (!owner) return accountExists(input.email);
  return mailLink(
    "/register/confirm",
    owner,
    "Selesaikan pendaftaran LaundryKu",
    `Buka tautan ini, lalu masukkan kata sandi yang Anda buat untuk mulai memakai LaundryKu di ${input.businessName}:`,
  );
}

/**
 * The link proves the address, the password proves it is the same person who registered.
 * Without the second check, a stranger could register somebody else's email with a password of
 * their own and wait for the owner of that address to open the link.
 */
export async function confirmRegistration(
  input: ConfirmRegistrationInput,
  userAgent: string | null = null,
) {
  const now = new Date();
  const result = await inTransaction(null, async (tx) => {
    const id = await repository.consumeLink(tx, hashToken(input.token), now);
    const owner = id && (await repository.lockEmployee(tx, id));
    if (!owner || owner.approvedAt || owner.role !== "owner") throw deadLink();
    if (!(await verifyPassword(owner.passwordHash, input.password)))
      // Rolls back, so the link can be tried again until it expires.
      throw new AppError(
        "INVALID_CREDENTIALS",
        "Kata sandi tidak sama dengan yang Anda buat saat mendaftar. Lupa? Daftar sekali lagi dengan email yang sama.",
      );
    await repository.updateEmployee(tx, owner.id, { approvedAt: now, passwordChangedAt: now });
    await repository.insertActivity(tx, owner, {
      action: "business_registered",
      subjectId: owner.id,
    });
    return openSession(tx, owner, userAgent, now);
  });
  return result;
}

/** Runs once a day, see instrumentation.ts. */
export async function removeUnfinished() {
  const before = new Date(Date.now() - UNFINISHED_DAYS * 86_400_000);
  return inTransaction(null, async (tx) => {
    await repository.deleteExpired(tx, before);
    return repository.deleteUnfinished(tx, before);
  });
}

export async function getJoinPage(joinCode: string) {
  const business = await repository.findBusiness(db(), { joinCode });
  if (!business || business.suspendedAt) return null;
  return { businessName: business.name, open: business.registrationOpen };
}

/** Anyone with the link can ask to join, but nobody gets in before an owner approves. */
export async function joinBusiness(input: JoinInput): Promise<Delivery> {
  const passwordHash = await hashPassword(input.password);
  const created = await inTransaction(null, async (tx) => {
    const found = await repository.findBusiness(tx, { joinCode: input.joinCode });
    if (found) await repository.lockBusiness(tx, found.id);
    // Read again under the lock: the link may have been replaced a moment ago.
    const business = await repository.findBusiness(tx, { joinCode: input.joinCode });
    if (!business || business.suspendedAt)
      throw new AppError("NOT_FOUND", "Tautan pendaftaran tidak berlaku. Minta yang baru.");
    const full = (await repository.countPending(tx, business.id)) >= MAX_PENDING_JOINS;
    if (!business.registrationOpen || full)
      throw new AppError("RULE_VIOLATION", "Pendaftaran sedang ditutup. Hubungi Pemilik.");
    // The role has no effect until approval, and the owner always chooses it.
    return repository.insertEmployee(tx, {
      businessId: business.id,
      name: input.name,
      email: input.email,
      passwordHash,
      role: "operator",
    });
  });
  return created || !isMailEnabled() ? NOTHING_TO_SEND : accountExists(input.email);
}

const alreadyHandled = () =>
  new AppError("CONFLICT", "Pendaftaran ini sudah ditangani. Data terbaru dimuat.");

export async function approveEmployee(actor: Employee, input: EmployeeAccessInput) {
  authorize(actor, "employees:manage");
  const { businessId } = actor;
  await inTransaction(actor.id, async (tx) => {
    if (!(await repository.approve(tx, businessId, input.id, input.role))) throw alreadyHandled();
    if (input.role !== "owner") {
      const assigned = await repository.assignShops(tx, businessId, input.id, input.shopIds);
      if (assigned === 0) throw new AppError("VALIDATION", "Pilih minimal satu cabang.");
    }
    await repository.insertActivity(tx, actor, {
      action: "employee_approved",
      subjectId: input.id,
      details: { role: input.role },
    });
  });
}

export async function rejectEmployee(actor: Employee, id: string) {
  authorize(actor, "employees:manage");
  await inTransaction(actor.id, async (tx) => {
    if (!(await repository.deletePending(tx, actor.businessId, id))) throw alreadyHandled();
    await repository.insertActivity(tx, actor, { action: "employee_rejected", subjectId: id });
  });
}

export async function setRegistrationOpen(actor: Employee, open: boolean) {
  authorize(actor, "employees:manage");
  await inTransaction(actor.id, async (tx) => {
    await repository.updateBusiness(tx, actor.businessId, { registrationOpen: open });
    await repository.insertActivity(tx, actor, {
      action: open ? "registration_opened" : "registration_closed",
      subjectId: actor.businessId,
    });
  });
}

/** The old link stops working at once. People who already asked to join stay on the list. */
export async function replaceJoinLink(actor: Employee) {
  authorize(actor, "employees:manage");
  await inTransaction(actor.id, async (tx) => {
    await repository.updateBusiness(tx, actor.businessId, { joinCode: newCode(12) });
    await repository.insertActivity(tx, actor, {
      action: "join_link_changed",
      subjectId: actor.businessId,
    });
  });
}

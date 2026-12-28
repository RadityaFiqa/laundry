import "server-only";
import { db, inTransaction } from "@/server/db/client";
import { env } from "@/server/env";
import { isMailEnabled, sendMail } from "@/server/mail";
import { AppError } from "@/shared/lib/app-error";
import type { Employee } from "./access";
import type { EmployeeAccessInput, JoinInput, RegisterBusinessInput } from "./contract";
import { hashPassword, newCode } from "./crypto";
import { authorize, MAX_PENDING_JOINS } from "./domain";
import { type Delivery, NOTHING_TO_SEND } from "./password-links";
import * as repository from "./repository";

const loginLink = () => new URL("/login", env().APP_ORIGIN).href;
const accountExists = (to: string): Delivery => ({
  delivery: sendMail({ to, template: "account-exists", data: { link: loginLink() } }),
});

/** The first branch carries the name of the laundry, and can be renamed in the settings. */
export const firstShop = (input: Pick<RegisterBusinessInput, "businessName" | "whatsapp">) => ({
  name: input.businessName,
  whatsapp: input.whatsapp,
});

/**
 * Creates a laundry with its first branch and owner, who can sign in right away. The answer is the
 * same for a known email, and that person hears about it by email. Whoever owns an address that
 * somebody else registered can take the account over with a password reset.
 */
export async function registerBusiness(input: RegisterBusinessInput): Promise<Delivery> {
  if (!isMailEnabled())
    throw new AppError("RULE_VIOLATION", "Pendaftaran belum dibuka. Coba lagi nanti.");
  const passwordHash = await hashPassword(input.password);
  const owner = await inTransaction(null, async (tx) => {
    if (await repository.findByEmail(tx, input.email)) return null;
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
      approvedAt: new Date(),
    });
    // Two forms with the same new email at once: the other one won.
    if (!created) throw new AppError("CONFLICT", "Coba kirim sekali lagi.");
    await repository.insertFirstShop(tx, {
      ...firstShop(input),
      businessId: business.id,
      code: newCode(6),
    });
    await repository.insertActivity(tx, created, {
      action: "business_registered",
      subjectId: created.id,
    });
    return created;
  });
  if (!owner) return accountExists(input.email);
  return {
    delivery: sendMail({
      to: owner.email,
      template: "welcome",
      data: {
        name: owner.name,
        businessName: input.businessName,
        email: owner.email,
        link: loginLink(),
      },
    }),
  };
}

/** Sessions and links that ended a week ago. Runs once a day, see instrumentation.ts. */
export const removeExpired = () =>
  repository.deleteExpired(db(), new Date(Date.now() - 7 * 86_400_000));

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

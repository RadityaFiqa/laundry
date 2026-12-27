import "server-only";
import { db } from "@/server/db/client";
import { env } from "@/server/env";
import { isMailEnabled, sendMail } from "@/server/mail";
import { AppError } from "@/shared/lib/app-error";
import type { ApproveInput, JoinInput, RegisterBusinessInput, Team } from "./contract";
import { hashPassword, newCode, newToken } from "./crypto";
import { authorize, MAX_PENDING_JOINS } from "./domain";
import { type Delivery, mailPasswordLink } from "./password-links";
import * as repository from "./repository";
import type { Employee } from "./service";

const accountExists = (to: string): Delivery => ({
  delivery: sendMail({
    to,
    subject: "Anda sudah punya akun LaundryKu",
    text: `Email ini sudah terdaftar. Masuk di ${env().APP_ORIGIN}/login, atau pakai Lupa kata sandi di halaman itu.\n\nAbaikan email ini bila Anda tidak mencoba mendaftar.`,
  }),
});

/**
 * Creates a laundry with its first branch and owner. Nobody can sign in until the owner opens
 * the email link and chooses a password. The answer is the same for a known email.
 */
export async function registerBusiness(input: RegisterBusinessInput): Promise<Delivery> {
  if (!isMailEnabled())
    throw new AppError("RULE_VIOLATION", "Pendaftaran belum dibuka. Coba lagi nanti.");
  const unusable = await hashPassword(newToken());
  const created = await db().transaction(async (tx) => {
    if (await repository.findByEmail(tx, input.email)) return undefined;
    const business = await repository.insertBusiness(tx, {
      name: input.businessName,
      joinCode: newCode(12),
    });
    await repository.insertFirstShop(tx, {
      ...input.shop,
      businessId: business.id,
      code: newCode(6),
    });
    return repository.insertEmployee(tx, {
      businessId: business.id,
      name: input.name,
      email: input.email,
      passwordHash: unusable,
      role: "owner",
    });
  });
  const owner = created ?? (await repository.findByEmail(db(), input.email));
  if (!owner || owner.approvedAt || owner.role !== "owner") return accountExists(input.email);
  return mailPasswordLink(
    owner,
    "Selesaikan pendaftaran LaundryKu",
    `Buka tautan ini untuk membuat kata sandi dan mulai memakai LaundryKu untuk ${input.businessName}:`,
  );
}

export async function getJoinPage(joinCode: string) {
  const business = await repository.findBusiness(db(), { joinCode });
  if (!business || business.suspendedAt) return null;
  return { businessName: business.name, open: business.registrationOpen };
}

/** Anyone with the link can ask to join, but nobody gets in before an owner approves. */
export async function joinBusiness(input: JoinInput): Promise<Delivery> {
  const passwordHash = await hashPassword(input.password);
  const created = await db().transaction(async (tx) => {
    const business = await repository.findBusiness(tx, { joinCode: input.joinCode });
    if (!business || business.suspendedAt)
      throw new AppError("NOT_FOUND", "Tautan pendaftaran tidak berlaku. Minta yang baru.");
    await repository.lockBusiness(tx, business.id);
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
  return created || !isMailEnabled() ? { delivery: Promise.resolve() } : accountExists(input.email);
}

export async function getTeam(actor: Employee): Promise<Team> {
  authorize(actor, "employees:manage");
  const [business, shops, people, assignments] = await Promise.all([
    repository.findBusiness(db(), { id: actor.businessId }),
    repository.listReachableShops(db(), actor),
    repository.listEmployees(db(), actor.businessId),
    repository.listAssignments(db(), actor.businessId),
  ]);
  if (!business) throw new AppError("NOT_FOUND", "Laundry tidak ditemukan.");
  return {
    joinLink: new URL(`/join/${business.joinCode}`, env().APP_ORIGIN).href,
    registrationOpen: business.registrationOpen,
    shops: shops.map(({ id, name }) => ({ id, name })),
    pending: people
      .filter((person) => !person.approvedAt)
      .map(({ id, name, email }) => ({ id, name, email })),
    members: people
      .filter((person) => person.approvedAt)
      .map(({ id, name, email, role, isActive, totpEnabledAt }) => ({
        id,
        name,
        email,
        role,
        isActive,
        twoFactorEnabled: totpEnabledAt !== null,
        shopIds: assignments.filter((a) => a.employeeId === id).map((a) => a.shopId),
      })),
  };
}

const alreadyHandled = () =>
  new AppError("CONFLICT", "Pendaftaran ini sudah ditangani. Data terbaru dimuat.");

export async function approveEmployee(actor: Employee, input: ApproveInput) {
  authorize(actor, "employees:manage");
  const { businessId } = actor;
  await db().transaction(async (tx) => {
    if (!(await repository.approve(tx, businessId, input.id, input.role))) throw alreadyHandled();
    if (input.role !== "owner") {
      const assigned = await repository.assignShops(tx, businessId, input.id, input.shopIds);
      if (assigned === 0) throw new AppError("VALIDATION", "Pilih minimal satu cabang.");
    }
    await repository.log(tx, {
      businessId,
      employeeId: actor.id,
      action: `employee.approved.${input.role}`,
      subjectId: input.id,
    });
  });
}

export async function rejectEmployee(actor: Employee, id: string) {
  authorize(actor, "employees:manage");
  const { businessId } = actor;
  await db().transaction(async (tx) => {
    if (!(await repository.deletePending(tx, businessId, id))) throw alreadyHandled();
    await repository.log(tx, {
      businessId,
      employeeId: actor.id,
      action: "employee.rejected",
      subjectId: id,
    });
  });
}

export async function setRegistrationOpen(actor: Employee, open: boolean) {
  authorize(actor, "employees:manage");
  await repository.setRegistrationOpen(db(), actor.businessId, open);
}

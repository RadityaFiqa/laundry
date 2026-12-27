import "server-only";
import { db, inTransaction } from "@/server/db/client";
import { env } from "@/server/env";
import { isMailEnabled, sendMail } from "@/server/mail";
import { AppError } from "@/shared/lib/app-error";
import type { Employee } from "./access";
import type { SetPasswordInput } from "./contract";
import { hashPassword, hashToken, newToken } from "./crypto";
import { authorize, LINK_MINUTES, MAX_LINKS_PER_HOUR } from "./domain";
import * as repository from "./repository";

/** The caller answers without waiting for it: a slower answer would reveal a known email. */
export type Delivery = { delivery: Promise<void> };
export const NOTHING_TO_SEND: Delivery = { delivery: Promise.resolve() };

const FOOTER = `Tautan berlaku ${LINK_MINUTES} menit dan hanya bisa dipakai sekali. Abaikan email ini bila Anda tidak memintanya.`;

/** The token sits after "#", so it never reaches server or proxy logs. */
async function createLink(path: string, employeeId: string, createdBy: string | null) {
  const token = newToken();
  await repository.insertLink(db(), {
    tokenHash: hashToken(token),
    employeeId,
    createdBy,
    expiresAt: new Date(Date.now() + LINK_MINUTES * 60_000),
  });
  return new URL(`${path}#${token}`, env().APP_ORIGIN).href;
}

export async function mailLink(
  path: "/set-password" | "/register/confirm",
  employee: { id: string; name: string; email: string },
  subject: string,
  intro: string,
): Promise<Delivery> {
  const hourAgo = new Date(Date.now() - 3_600_000);
  if ((await repository.countRecentLinks(db(), employee.id, hourAgo)) >= MAX_LINKS_PER_HOUR)
    return NOTHING_TO_SEND;
  const link = await createLink(path, employee.id, null);
  const text = `Halo ${employee.name},\n\n${intro}\n${link}\n\n${FOOTER}`;
  return { delivery: sendMail({ to: employee.email, subject, text }) };
}

const mayChoosePassword = (employee: { isActive: boolean; approvedAt: Date | null } | undefined) =>
  Boolean(employee?.isActive && employee.approvedAt);

/** Always ends the same way, so the page never reveals which emails have an account. */
export async function requestPasswordReset(email: string): Promise<Delivery> {
  if (!isMailEnabled()) return NOTHING_TO_SEND;
  const employee = await repository.findByEmail(db(), email);
  if (!employee || !mayChoosePassword(employee)) return NOTHING_TO_SEND;
  return mailLink(
    "/set-password",
    employee,
    "Buat kata sandi baru LaundryKu",
    "Buka tautan ini untuk membuat kata sandi baru:",
  );
}

/** For people who cannot open their email. The owner shares the link in person or by chat. */
export async function createPasswordLink(actor: Employee, employeeId: string) {
  authorize(actor, "employees:manage");
  const employee = (await repository.listEmployees(db(), actor.businessId)).find(
    (row) => row.id === employeeId,
  );
  if (!employee || !mayChoosePassword(employee))
    throw new AppError("NOT_FOUND", "Akun ini tidak ditemukan atau tidak aktif.");
  if (employee.id === actor.id)
    throw new AppError("RULE_VIOLATION", "Ganti kata sandi Anda sendiri di Keamanan akun.");
  const link = await createLink("/set-password", employee.id, actor.id);
  await inTransaction(actor.id, (tx) =>
    repository.insertActivity(tx, actor, {
      action: "password_link_created",
      subjectId: employee.id,
    }),
  );
  return { link, minutes: LINK_MINUTES };
}

export const deadLink = () =>
  new AppError("RULE_VIOLATION", "Tautan sudah dipakai atau kedaluwarsa. Minta yang baru.");

/** Ends every session and every other link. Two-step verification stays on. */
export async function setPassword(input: SetPasswordInput) {
  const now = new Date();
  const passwordHash = await hashPassword(input.password);
  await inTransaction(null, async (tx) => {
    const id = await repository.consumeLink(tx, hashToken(input.token), now);
    const employee = id && (await repository.lockEmployee(tx, id));
    if (!employee || !mayChoosePassword(employee)) throw deadLink();
    await repository.updateEmployee(tx, employee.id, {
      passwordHash,
      passwordChangedAt: now,
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockedUntil: null,
    });
    await repository.consumeLinksOf(tx, employee.id, now);
    await repository.deleteSessionsOf(tx, employee.id);
    await repository.insertActivity(tx, employee, {
      action: "password_changed",
      subjectId: employee.id,
    });
  });
}

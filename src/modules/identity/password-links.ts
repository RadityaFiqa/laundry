import "server-only";
import { db } from "@/server/db/client";
import { env } from "@/server/env";
import { isMailEnabled, sendMail } from "@/server/mail";
import { AppError } from "@/shared/lib/app-error";
import type { SetPasswordInput } from "./contract";
import { hashPassword, hashToken, newToken } from "./crypto";
import { authorize, LINK_MINUTES, MAX_LINKS_PER_HOUR } from "./domain";
import * as repository from "./repository";
import type { Employee } from "./service";

/** The caller answers without waiting for it: a slower answer would reveal a known email. */
export type Delivery = { delivery: Promise<void> };
export const NOTHING_TO_SEND: Delivery = { delivery: Promise.resolve() };

const FOOTER = `Tautan berlaku ${LINK_MINUTES} menit dan hanya bisa dipakai sekali. Abaikan email ini bila Anda tidak memintanya.`;

/** The token sits after "#", so it never reaches server or proxy logs. */
async function createLink(employeeId: string, createdBy: string | null) {
  const token = newToken();
  await repository.insertLink(db(), {
    tokenHash: hashToken(token),
    employeeId,
    createdBy,
    expiresAt: new Date(Date.now() + LINK_MINUTES * 60_000),
  });
  return new URL(`/set-password#${token}`, env().APP_ORIGIN).href;
}

export async function mailPasswordLink(
  employee: { id: string; name: string; email: string },
  subject: string,
  intro: string,
): Promise<Delivery> {
  const hourAgo = new Date(Date.now() - 3_600_000);
  if ((await repository.countRecentLinks(db(), employee.id, hourAgo)) >= MAX_LINKS_PER_HOUR)
    return NOTHING_TO_SEND;
  const link = await createLink(employee.id, null);
  const text = `Halo ${employee.name},\n\n${intro}\n${link}\n\n${FOOTER}`;
  return { delivery: sendMail({ to: employee.email, subject, text }) };
}

/** Always ends the same way, so the page never reveals which emails have an account. */
export async function requestPasswordReset(email: string): Promise<Delivery> {
  if (!isMailEnabled()) return NOTHING_TO_SEND;
  const employee = await repository.findLinkable(db(), { email });
  if (!employee) return NOTHING_TO_SEND;
  return mailPasswordLink(
    employee,
    "Buat kata sandi baru LaundryKu",
    "Buka tautan ini untuk membuat kata sandi baru:",
  );
}

/** For people who cannot open their email. The owner shares the link in person or by chat. */
export async function createPasswordLink(actor: Employee, employeeId: string) {
  authorize(actor, "employees:manage");
  const { businessId } = actor;
  const employee = await repository.findLinkable(db(), { id: employeeId, businessId });
  if (!employee) throw new AppError("NOT_FOUND", "Akun ini tidak ditemukan atau tidak aktif.");
  const link = await createLink(employee.id, actor.id);
  await repository.log(db(), {
    businessId,
    employeeId: actor.id,
    action: "employee.password_link_created",
    subjectId: employee.id,
  });
  return { link };
}

/** Also finishes the registration of a new laundry, because the link proves the email address. */
export async function setPassword(input: SetPasswordInput) {
  const now = new Date();
  const passwordHash = await hashPassword(input.password);
  await db().transaction(async (tx) => {
    const employeeId = await repository.consumeLink(tx, hashToken(input.token), now);
    const businessId =
      employeeId && (await repository.savePassword(tx, employeeId, passwordHash, now));
    if (!employeeId || !businessId)
      throw new AppError(
        "RULE_VIOLATION",
        "Tautan sudah dipakai atau kedaluwarsa. Minta yang baru.",
      );
    await repository.log(tx, {
      businessId,
      employeeId,
      action: "employee.password_set",
      subjectId: employeeId,
    });
  });
}

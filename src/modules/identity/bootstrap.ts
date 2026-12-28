import "server-only";
import { inTransaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import type { RegisterBusinessInput } from "./contract";
import { hashPassword, newCode, newTemporaryPassword } from "./crypto";
import { firstShop } from "./registration";
import * as repository from "./repository";

/**
 * Creates a laundry with its first branch and owner without email. It checks no role because
 * nobody can sign in yet, so it is left out of index.ts and only the terminal command uses it.
 */
export async function createBusiness(input: Omit<RegisterBusinessInput, "password">) {
  const temporaryPassword = newTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  await inTransaction(null, async (tx) => {
    const business = await repository.insertBusiness(tx, {
      name: input.businessName,
      joinCode: newCode(12),
    });
    await repository.insertFirstShop(tx, {
      ...firstShop(input),
      businessId: business.id,
      code: newCode(6),
    });
    const owner = await repository.insertEmployee(tx, {
      businessId: business.id,
      name: input.name,
      email: input.email,
      role: "owner",
      passwordHash,
      mustChangePassword: true,
      approvedAt: new Date(),
    });
    if (!owner) throw new AppError("CONFLICT", "Email ini sudah dipakai akun lain.");
    await repository.insertActivity(tx, owner, {
      action: "business_registered",
      subjectId: owner.id,
    });
  });
  return { temporaryPassword };
}

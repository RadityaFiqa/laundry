import "server-only";
import { inTransaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import { hashPassword, newTemporaryPassword } from "./crypto";
import * as repository from "./repository";

/**
 * Creates the first owner. It checks no role because nobody can sign in yet, so it is left out of
 * index.ts and only the terminal command uses it.
 */
export async function createFirstOwner(input: { name: string; email: string }) {
  const temporaryPassword = newTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  await inTransaction(null, async (tx) => {
    await repository.lockEmployeeTable(tx);
    if ((await repository.lockActiveOwners(tx)).length > 0)
      throw new AppError("RULE_VIOLATION", "Sudah ada Pemilik aktif. Tambah akun lewat aplikasi.");
    const created = await repository.insertEmployee(tx, {
      ...input,
      role: "owner",
      passwordHash,
      mustChangePassword: true,
    });
    if (!created) throw new AppError("CONFLICT", "Email ini sudah dipakai karyawan lain.");
    await repository.insertActivity(tx, {
      actorId: created.id,
      action: "employee_created",
      subjectId: created.id,
      details: { role: "owner" },
    });
  });
  return { temporaryPassword };
}

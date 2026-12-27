import { createInterface } from "node:readline/promises";
import { createFirstOwner } from "@/modules/identity/bootstrap";
import { createEmployeeInput } from "@/modules/identity/contract";
import { closeDb } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";

/** Usage: pnpm run owner:create ["Name" email]. Asks for whatever is missing. */
const [, , ...args] = process.argv;
let [name, email] = args;
if (!name || !email) {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  name ||= await prompt.question("Nama Pemilik: ");
  email ||= await prompt.question("Email Pemilik: ");
  prompt.close();
}
const input = createEmployeeInput.omit({ role: true }).safeParse({ name, email });
try {
  if (!input.success) throw new AppError("VALIDATION", input.error.issues[0]?.message ?? "");
  const { temporaryPassword } = await createFirstOwner(input.data);
  console.log(`\nAkun Pemilik dibuat untuk ${input.data.email}`);
  console.log(`Kata sandi sementara: ${temporaryPassword}`);
  console.log("Hanya tampil sekali. Masuk di aplikasi, lalu ikuti langkah di layar.");
} catch (error) {
  if (!(error instanceof AppError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await closeDb();
}

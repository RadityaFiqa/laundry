import { createInterface } from "node:readline/promises";
import { createBusiness } from "@/modules/identity/bootstrap";
import { registerBusinessInput } from "@/modules/identity/contract";
import { closeDb } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";

/**
 * Makes a laundry with its first branch and owner without email, for a server that cannot send
 * any. Usage: pnpm run owner:create ["Laundry" "Branch" whatsapp "Name" email].
 */
const QUESTIONS = [
  "Nama laundry: ",
  "Nama cabang pertama: ",
  "WhatsApp cabang: ",
  "Nama Pemilik: ",
  "Email Pemilik: ",
];
const answers = process.argv.slice(2);
if (answers.length < QUESTIONS.length) {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  for (const question of QUESTIONS.slice(answers.length))
    answers.push(await prompt.question(question));
  prompt.close();
}
const [businessName, shopName, whatsapp, name, email] = answers;
const input = registerBusinessInput
  .omit({ password: true })
  .safeParse({ businessName, shop: { name: shopName, whatsapp }, name, email });
try {
  if (!input.success) throw new AppError("VALIDATION", input.error.issues[0]?.message ?? "");
  const { temporaryPassword } = await createBusiness(input.data);
  console.log(`\nLaundry dan akun Pemilik dibuat untuk ${input.data.email}`);
  console.log(`Kata sandi sementara: ${temporaryPassword}`);
  console.log("Hanya tampil sekali. Masuk di aplikasi, lalu ikuti langkah di layar.");
} catch (error) {
  if (!(error instanceof AppError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await closeDb();
}

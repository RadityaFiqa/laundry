import { Client } from "pg";

/**
 * Usage: pnpm run db:backup. Copies the database next to itself, on the same server, for the
 * minutes around a migration. It does not replace the nightly backup, which leaves the server.
 */
const url = new URL(process.env.DATABASE_URL ?? "");
const source = decodeURIComponent(url.pathname.slice(1));
const stamp = new Date().toISOString().slice(0, 16).replace(/\D/g, "");
const copy = `${source}_backup_${stamp}`;
if (!/^[a-z0-9_]{1,63}$/.test(copy)) throw new Error("This database name is not supported.");

url.pathname = "/postgres";
const admin = new Client({ connectionString: url.href });
await admin.connect();
try {
  await admin.query(`create database ${copy} template ${source}`);
  console.log(`Cadangan dibuat: ${copy}`);
} catch (error) {
  // 55006: someone is still connected, so a copy could miss what they write.
  if ((error as { code?: string }).code !== "55006") throw error;
  console.error("Aplikasi masih tersambung ke database. Hentikan dulu, lalu ulangi.");
  process.exitCode = 1;
} finally {
  await admin.end();
}

import { rehearse } from "./rehearsal";

/** Usage: pnpm run db:rehearse. Changes nothing in the database of DATABASE_URL. */
const { before, after, waiting } = await rehearse(process.env.DATABASE_URL ?? "");
const rows = Object.keys(before).map((name) => ({
  Angka: name,
  Sebelum: before[name],
  Sesudah: after[name],
  Sama: before[name] === after[name] ? "ya" : "TIDAK",
}));
console.log(`${waiting} migrasi dicoba pada salinan. Salinannya sudah dihapus.`);
console.table(rows);
if (rows.some((row) => row.Sama !== "ya")) {
  console.error("Ada angka yang berubah. Jangan menerapkan migrasi ini.");
  process.exitCode = 1;
}

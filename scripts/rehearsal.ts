import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client, Pool } from "pg";

/** The numbers that a migration must leave exactly as they were. */
const FIGURES = {
  "Jumlah nota": "select count(*)::text as value from orders",
  "Total pembayaran":
    "select coalesce(sum(amount), 0)::text as value from payments where voided_at is null",
  Piutang: `select coalesce(sum(b.balance_due), 0)::text as value from order_balances b
    join orders o on o.id = b.order_id where o.cancelled_at is null`,
  "Sisa stok": `select coalesce(string_agg(s.name || ' ' || l.on_hand, ', ' order by s.id), '-') as value
    from supply_levels l join supplies s on s.id = l.supply_id`,
  "Sisa kuota": "select coalesce(sum(remaining), 0)::text as value from customer_package_balances",
  "Voucher belum dipakai":
    "select count(*)::text as value from vouchers where redeemed_order_id is null",
  // One fingerprint over every order: id, number, tracking code, and what is still owed.
  "Nomor nota, tautan, dan sisa bayar": `select md5(coalesce(string_agg(concat_ws('|', o.id,
      o.tracking_code, o.order_date, o.daily_number, b.total, b.paid), ',' order by o.id), '')) as value
    from orders o join order_balances b on b.order_id = o.id`,
};

const FOLDER = "./drizzle";
type Entry = { idx: number; tag: string };
const entries = () =>
  (
    JSON.parse(readFileSync(path.join(FOLDER, "meta/_journal.json"), "utf8")) as {
      entries: Entry[];
    }
  ).entries;

/** Applies the first `count` migrations, so a database can be built as it was back then. */
export async function migrateUpTo(client: Client, count: number) {
  for (const { tag } of entries().slice(0, count))
    for (const statement of readFileSync(path.join(FOLDER, `${tag}.sql`), "utf8").split(
      "--> statement-breakpoint",
    ))
      await client.query(statement);
}

export async function readFigures(client: Client) {
  const figures: Record<string, string> = {};
  for (const [name, query] of Object.entries(FIGURES))
    figures[name] = (await client.query<{ value: string }>(query)).rows[0]?.value ?? "";
  return figures;
}

/** Copies every row as it is. The source is only read. */
async function copyRows(source: Client, target: Client) {
  const { rows: tables } = await source.query<{ name: string }>(
    "select quote_ident(tablename) as name from pg_tables where schemaname = 'public'",
  );
  // Triggers and foreign keys stay quiet, for this connection only.
  await target.query("set session_replication_role = replica");
  for (const { name } of tables) {
    const { rows } = await source.query<{ data: string }>(
      `select coalesce(json_agg(t), '[]')::text as data from ${name} t`,
    );
    const { rows: columns } = await target.query<{ name: string }>(
      `select quote_ident(attname) as name from pg_attribute
       where attrelid = $1::regclass and attnum > 0 and not attisdropped and attgenerated = ''`,
      [name],
    );
    const list = columns.map((column) => column.name).join(", ");
    await target.query(
      `insert into ${name} (${list}) overriding system value
       select ${list} from json_populate_recordset(null::${name}, $1::json)`,
      [rows[0]?.data],
    );
  }
  await target.query("set session_replication_role = default");
}

/**
 * Tries the waiting migrations on a copy that is thrown away afterwards.
 * The database in `url` is read inside one read-only transaction and never changed.
 */
export async function rehearse(url: string) {
  const name = `laundryku_rehearsal_${randomBytes(4).toString("hex")}`;
  const copyUrl = new URL(url);
  copyUrl.pathname = `/${name}`;
  const source = new Client({ connectionString: url });
  await source.connect();
  const target = new Client({ connectionString: copyUrl.href });
  let created = false;
  try {
    await source.query(`create database ${name}`);
    created = true;
    await target.connect();
    await source.query("begin transaction isolation level repeatable read read only");
    const { rows: applied } = await source.query<{ hash: string; created_at: string }>(
      "select hash, created_at from drizzle.__drizzle_migrations order by created_at",
    );
    await migrateUpTo(target, applied.length);
    await copyRows(source, target);
    await source.query("rollback");
    await target.query(
      `create schema if not exists drizzle;
       create table drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)`,
    );
    for (const row of applied)
      await target.query(
        "insert into drizzle.__drizzle_migrations (hash, created_at) values ($1, $2)",
        [row.hash, row.created_at],
      );
    const before = await readFigures(target);
    const pool = new Pool({ connectionString: copyUrl.href, max: 1 });
    try {
      await migrate(drizzle(pool), { migrationsFolder: FOLDER });
    } finally {
      await pool.end();
    }
    return { before, after: await readFigures(target), waiting: entries().length - applied.length };
  } finally {
    await target.end().catch(() => {});
    await source.query("rollback").catch(() => {});
    if (created) await source.query(`drop database if exists ${name} with (force)`);
    await source.end();
  }
}

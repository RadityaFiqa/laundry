import { randomBytes } from "node:crypto";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client, Pool } from "pg";

/** Builds one database from the real migrations. Every test file then works on its own copy. */
export default async function setup() {
  const base =
    process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/postgres";
  const template = `laundryku_test_${randomBytes(4).toString("hex")}`;
  const admin = new Client({ connectionString: base });
  await admin.connect();
  await admin.query(`create database ${template}`);
  const url = new URL(base);
  url.pathname = `/${template}`;
  const pool = new Pool({ connectionString: url.href });
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  await pool.end();
  process.env.TEST_DATABASE_URL = base;
  process.env.TEST_DATABASE_TEMPLATE = template;
  process.env.APP_ORIGIN = "http://localhost:3000";
  process.env.TOTP_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  return async () => {
    const { rows } = await admin.query<{ datname: string }>(
      "select datname from pg_database where starts_with(datname, $1)",
      [template],
    );
    for (const { datname } of rows) await admin.query(`drop database ${datname} with (force)`);
    await admin.end();
  };
}

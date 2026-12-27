import { randomBytes } from "node:crypto";
import { Client } from "pg";

/** Runs before each test file, so files can run side by side. */
const base = process.env.TEST_DATABASE_URL ?? "";
const name = `${process.env.TEST_DATABASE_TEMPLATE}_${randomBytes(4).toString("hex")}`;
const admin = new Client({ connectionString: base });
await admin.connect();
await admin.query(`create database ${name} template ${process.env.TEST_DATABASE_TEMPLATE}`);
await admin.end();
const url = new URL(base);
url.pathname = `/${name}`;
process.env.DATABASE_URL = url.href;

import { expect, type Page } from "@playwright/test";
import { Secret, TOTP } from "otpauth";

/** Needs a freshly seeded database. Pass the values printed by `pnpm run db:seed`. */
const { E2E_PASSWORD = "", E2E_TOTP = "", E2E_SHOP = "" } = process.env;

export const SHOP = E2E_SHOP;
/** An address inside the first branch. */
export const at = (path: string) => `/s/${SHOP}${path}`;

export const ACCOUNTS = {
  owner: "raka@contoh.id",
  cashier: "wati@contoh.id",
  operator: "joko@contoh.id",
};
export type Account = keyof typeof ACCOUNTS;
export const stateOf = (account: Account) => `test-results/.auth/${account}.json`;

/** `ahead` takes the next code, for an account that already used the current one. */
export const totp = (secret: string, ahead = 0) =>
  new TOTP({ secret: Secret.fromBase32(secret) }).generate({
    timestamp: Date.now() + ahead * 30_000,
  });

export async function submitPassword(page: Page, email: string, password = E2E_PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Kata sandi").fill(password);
  await page.getByRole("button", { name: "Masuk" }).click();
}

/** Only the cashier uses two-step verification. */
export async function signIn(page: Page, account: Account) {
  await submitPassword(page, ACCOUNTS[account]);
  if (account === "cashier") {
    await expect(page.getByRole("heading", { name: "Masukkan kode" })).toBeVisible();
    await page.getByLabel("Enam angka").fill(totp(E2E_TOTP));
    await page.getByRole("button", { name: "Verifikasi" }).click();
  }
  // Owners reach two branches, the others only one.
  await expect(page).toHaveURL(account === "owner" ? "/shops" : at("/orders"));
}

declare global {
  interface Window {
    printed: number[];
  }
}

/** The real printer still needs a check by hand. */
export const fakePrinter = (page: Page) =>
  page.addInitScript(() => {
    window.printed = [];
    const port = {
      writable: null as WritableStream<Uint8Array> | null,
      async open() {
        this.writable = new WritableStream({ write: (c) => void window.printed.push(...c) });
      },
      async close() {},
    };
    Object.defineProperty(navigator, "serial", {
      value: { getPorts: async () => [], requestPort: async () => port },
    });
  });
export const printed = (page: Page) => page.evaluate(() => String.fromCharCode(...window.printed));

const send = async (page: Page, path: string, data: unknown) => {
  const response = await page.request.post(`/api/trpc/${path}`, {
    headers: { origin: "http://localhost:3000" },
    data: { shop: SHOP, ...(data as object) },
  });
  expect(response.status(), await response.text()).toBe(200);
  return response;
};

/** Brings an order to the customer's hands through the API, paid in cash. */
export async function completeOrder(page: Page, id: string, amount: number) {
  await send(page, "orders.changeStatus", { id, from: "received", to: "ready", shelf: "A1" });
  await send(page, "orders.handOver", {
    id,
    payment: { id: crypto.randomUUID(), amount, method: "cash" },
  });
}

/** Stores an order through the API, for tests about what happens afterwards. */
export async function addOrder(page: Page, quantity = 3) {
  const get = async (path: string) => (await (await page.request.get(path)).json()).result.data;
  const input = (values: object) => encodeURIComponent(JSON.stringify({ shop: SHOP, ...values }));
  const services = await get(`/api/trpc/catalog.services?input=${input({})}`);
  const customers = await get(`/api/trpc/customers.search?input=${input({ query: "Rina" })}`);
  const response = await page.request.post("/api/trpc/orders.create", {
    headers: { origin: "http://localhost:3000" },
    data: {
      shop: SHOP,
      id: crypto.randomUUID(),
      customerId: customers[0].id,
      items: [{ kind: "service", id: services[0].id, quantity }],
      benefit: null,
      dueOn: null,
      bagCount: 1,
      notes: null,
      payment: null,
      expectedQuota: 0,
      expectedTotal: services[0].price * quantity,
    },
  });
  expect(response.status()).toBe(200);
  return (await response.json()).result.data as { id: string; number: string; trackingUrl: string };
}

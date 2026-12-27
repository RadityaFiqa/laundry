import { expect, test } from "@playwright/test";
import { addOrder, at, SHOP, submitPassword, totp } from "./helpers";

const { E2E_TOTP = "" } = process.env;

test("signs in with two steps and moves an order", async ({ page, request }) => {
  await page.goto(at("/orders"));
  await expect(page).toHaveURL("/login");

  await submitPassword(page, "wati@contoh.id");
  await expect(page.getByRole("heading", { name: "Masukkan kode" })).toBeVisible();

  // A password alone must not open the shop.
  await page.goto(at("/orders"));
  await expect(page).toHaveURL("/login/verify");
  await page.getByLabel("Enam angka").fill(totp(E2E_TOTP, 1));
  await page.getByRole("button", { name: "Verifikasi" }).click();
  await expect(page).toHaveURL(at("/orders"));

  const order = await addOrder(page);
  await page.goto(at("/orders"));
  await page.getByRole("link", { name: new RegExp(order.number) }).click();
  await page.getByRole("button", { name: "Lanjut ke Dicuci" }).click();
  await expect(page.getByRole("button", { name: "Lanjut ke Dikeringkan" })).toBeEnabled();
  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: "Dicuci, sekarang" })).toBeVisible();

  // Another phone moves the order first: the screen returns to the real status with a message.
  await page.request.post("/api/trpc/orders.changeStatus", {
    headers: { origin: "http://localhost:3000" },
    data: { shop: SHOP, id: order.id, from: "washing", to: "ironing" },
  });
  await page.getByRole("button", { name: "Lanjut ke Dikeringkan" }).click();
  await expect(page.getByText("Status sudah diubah orang lain")).toBeVisible();
  await expect(page.getByRole("button", { name: "Lanjut ke Dikemas" })).toBeVisible();

  expect((await request.get(`/api/trpc/orders.board?input={"shop":"${SHOP}"}`)).status()).toBe(401);
  expect((await request.post("/api/trpc/auth.logout", { data: {} })).status()).toBe(403);

  await page.getByRole("link", { name: "Kembali" }).click();
  await page.getByRole("link", { name: "Pengaturan" }).click();
  await page.getByRole("button", { name: "Keluar" }).click();
  await expect(page).toHaveURL("/login");
});

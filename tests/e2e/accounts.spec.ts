import { expect, test } from "@playwright/test";
import { stateOf, submitPassword, totp } from "./helpers";

test.use({ storageState: stateOf("owner") });

test("a new cashier goes from a temporary password to the order board", async ({
  page: owner,
  browser,
}) => {
  await owner.goto("/orders");
  await owner.getByRole("link", { name: "Pengaturan" }).click();
  await owner.getByRole("link", { name: /Karyawan/ }).click();
  await owner.getByRole("link", { name: "Tambah karyawan" }).click();
  await owner.getByLabel("Nama").fill("Sari");
  await owner.getByLabel("Email").fill("sari@contoh.id");
  await owner.getByRole("button", { name: "Buat akun" }).click();
  const temporary = await owner.getByTestId("temporary-password").innerText();
  await owner.getByRole("link", { name: "Selesai" }).click();
  await expect(owner.getByText("Raka membuat akun Sari")).toBeVisible();

  const page = await (
    await browser.newContext({ storageState: { cookies: [], origins: [] } })
  ).newPage();
  await submitPassword(page, "sari@contoh.id", temporary);
  await expect(page.getByRole("heading", { name: "Pasang Google Authenticator" })).toBeVisible();
  await page.goto("/orders");
  await expect(page).toHaveURL("/login/setup");
  const uri = await page
    .getByRole("link", { name: "Buka Google Authenticator" })
    .getAttribute("href");
  await page
    .getByLabel("Enam angka")
    .fill(totp(new URL(uri ?? "").searchParams.get("secret") ?? ""));
  await page.getByRole("button", { name: "Aktifkan" }).click();
  const codes = page.getByRole("list", { name: "Kode cadangan" }).getByRole("listitem");
  await expect(codes).toHaveCount(10);
  const recoveryCode = await codes.first().innerText();
  await page.getByRole("button", { name: "Sudah saya simpan" }).click();

  await expect(page).toHaveURL("/login/password");
  await page.getByLabel("Kata sandi baru", { exact: true }).fill("sandi-baru-sari");
  await page.getByLabel("Ulangi kata sandi baru").fill("sandi-baru-sari");
  await page.getByRole("button", { name: "Simpan kata sandi" }).click();
  await expect(page).toHaveURL("/orders");

  // A cashier sees no owner pages, and the server refuses the calls behind them.
  await expect(page.getByRole("link", { name: "Ringkasan" })).toHaveCount(0);
  await page.goto("/settings/employees");
  await expect(page.getByRole("heading", { name: "Halaman tidak ditemukan" })).toBeVisible();
  expect((await page.request.get("/api/trpc/employees.list")).status()).toBe(403);

  await submitPassword(page, "sari@contoh.id", "sandi-baru-sari");
  await page.getByRole("button", { name: "HP hilang? Pakai kode cadangan" }).click();
  await page.getByLabel("Kode cadangan").fill(recoveryCode.toLowerCase());
  await page.getByRole("button", { name: "Verifikasi" }).click();
  await expect(page.getByText("Sisa kode cadangan: 9.")).toBeVisible();
  await page.getByRole("button", { name: "Nanti saja" }).click();
  await expect(page).toHaveURL("/orders");
});

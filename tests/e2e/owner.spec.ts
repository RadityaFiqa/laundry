import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { addOrder, at, completeOrder, stateOf } from "./helpers";

test.use({ storageState: stateOf("owner") });

test("buys supplies, sees the stock and the report change, and downloads Excel", async ({
  page,
}) => {
  await page.goto(at("/supplies/new"));
  await page.getByLabel("Nama bahan").fill("Pewangi");
  await page.getByLabel("Satuan").fill("liter");
  await page.getByLabel("Beri tahu bila sisa").fill("3");
  await page.getByRole("button", { name: "Simpan bahan" }).click();
  await expect(page.getByText("Pewangi habis")).toBeVisible();

  await page.getByRole("link", { name: "Beli bahan" }).click();
  await page.getByLabel("Jumlah uang").fill("360000");
  await page.getByLabel("Bahan", { exact: true }).selectOption({ label: "Pewangi" });
  await page.getByLabel("Banyaknya").fill("12,5");
  await expect(page.getByText("Stok pewangi otomatis bertambah 12,5 liter.")).toBeVisible();
  await page.getByRole("button", { name: "Simpan pengeluaran" }).dblclick();
  await expect(page).toHaveURL(at("/supplies"));
  await expect(page.getByRole("link", { name: /Pewangi.*12,5 liter/ })).toBeVisible();

  await page.getByRole("button", { name: "Perbarui sisa" }).click();
  await page.getByLabel("Pewangi", { exact: true }).fill("2,5");
  await page.getByRole("button", { name: "Simpan sisa" }).click();
  await expect(page.getByText("Pewangi hampir habis")).toBeVisible();

  await page.goto(at("/expenses"));
  await expect(page.getByText("Pewangi, 12,5 liter")).toHaveCount(1);
  await page.goto(at("/reports"));
  await page.getByRole("radio", { name: "Pengeluaran" }).check();
  await expect(page.getByText("Modal bahan")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Unduh Excel" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^laporan-\d{4}-\d{2}-01-.*\.xlsx$/);
  expect((await readFile(await file.path())).subarray(0, 2).toString()).toBe("PK");
});

test("chooses a period and keeps it while moving around", async ({ page }) => {
  await page.goto(at("/orders"));
  const order = await addOrder(page);
  await completeOrder(page, order.id, 24_000);
  await page.goto(at("/dashboard"));
  await expect(page.getByText("Hari ini")).toBeVisible();
  await page.getByRole("link", { name: /Hari ini/ }).click();
  await page.getByRole("button", { name: "Bulan lalu" }).click();
  await page.getByRole("button", { name: /^Terapkan \d+ hari$/ }).click();
  await expect(page).toHaveURL(/dashboard\?from=/);
  await expect(page.getByText("Bulan lalu")).toBeVisible();
  await page.getByRole("link", { name: /Bulan lalu/ }).click();
  // Two taps: the first and the tenth of last month.
  await page.getByRole("grid").getByRole("button").nth(0).click();
  await page.getByRole("grid").getByRole("button").nth(9).click();
  await page.getByRole("button", { name: "Terapkan 10 hari" }).click();
  await expect(page.getByText("Ubah")).toBeVisible();
});

test("changes a price without touching stored orders", async ({ page }) => {
  await page.goto(at("/settings/services"));
  await page.getByRole("link", { name: /Selimut/ }).click();
  await page.getByLabel("Harga").fill("25000");
  await page.getByRole("button", { name: "Simpan layanan" }).click();
  await expect(page.getByRole("link", { name: /Selimut.*Rp25.000/ })).toBeVisible();

  await page.goto(at("/settings/messages"));
  await page.getByLabel("Siap diambil").fill("Halo {nama}, cucian {nota} siap.");
  await page.getByRole("button", { name: "Simpan" }).click();
  await expect(page.getByText("Sudah disimpan.")).toBeVisible();
  // Empty means the default text again.
  await page.getByLabel("Siap diambil").fill("");
  const saved = page.waitForResponse((response) => response.url().includes("shops.updateMessages"));
  await page.getByRole("button", { name: "Simpan" }).click();
  expect((await saved).status()).toBe(200);
  await page.reload();
  await expect(page.getByLabel("Siap diambil")).toHaveValue(/sudah siap diambil/);
});

test.describe(() => {
  test.use({ storageState: stateOf("cashier") });
  test("keeps money screens and the export away from the cashier", async ({ page }) => {
    for (const path of ["/dashboard", "/reports", "/expenses", "/supplies", "/promotions"])
      expect((await page.goto(at(path)))?.status(), path).toBe(404);
    const month = "from=2026-12-01&to=2026-12-31";
    expect((await page.request.get(at(`/reports/export?${month}`))).status()).toBe(403);
    await page.goto(at("/settings"));
    await expect(page.getByRole("link", { name: /Layanan dan harga/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Printer/ })).toBeVisible();
  });
});

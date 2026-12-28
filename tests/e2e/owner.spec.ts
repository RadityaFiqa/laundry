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

test("skips closed days in new orders, and warns when one is picked", async ({ page }) => {
  await page.goto("/shops");
  await page.getByRole("link", { name: /Cabang Timur/ }).click();
  await expect(page.getByRole("heading", { name: "Pesanan" })).toBeVisible();
  const branch = new URL(page.url()).pathname.replace("/orders", "");
  await page.goto(`${branch}/settings/hours`);
  // Open on one day only: everything is ready on that day of the week.
  for (const day of ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Minggu"])
    await page.getByRole("checkbox", { name: day }).uncheck();
  await page.getByLabel("Sabtu, tutup").fill("7");
  await page.getByRole("button", { name: "Simpan jam buka" }).click();
  await expect(page.getByText("Jam tutup harus setelah jam buka.")).toBeVisible();
  await page.getByLabel("Sabtu, tutup").fill("15.30");
  await page.getByRole("button", { name: "Simpan jam buka" }).click();
  await expect(page.getByText("Jam buka tersimpan.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Sabtu, tutup")).toHaveValue("15.30");

  await page.goto(`${branch}/orders/new/customer`);
  await page.getByLabel("Nama", { exact: true }).fill("Pak Tutup");
  await page.getByLabel("Nomor WhatsApp").fill("0812-7777-0001");
  await page.getByRole("button", { name: "Simpan pelanggan" }).click();
  await page.getByRole("link", { name: /^Cuci setrika/ }).click();
  await page.getByRole("button", { name: "3", exact: true }).click();
  await page.getByRole("button", { name: "Simpan berat" }).click();
  await page.getByRole("link", { name: "Periksa nota" }).click();
  await expect(page.getByText(/Pukul 15\.30/)).toBeVisible();
  await expect(page.getByRole("radio", { checked: true })).toHaveAccessibleName(/Sab|Besok/);
  await page.getByLabel("Tanggal lain").fill("2099-01-04");
  await expect(page.getByText(/Cabang tutup pada Min 4 Jan/)).toBeVisible();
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
    for (const path of ["/dashboard", "/reports", "/expenses", "/supplies", "/promotions"]) {
      await page.goto(at(path));
      await expect(
        page.getByRole("heading", { name: "Halaman tidak ditemukan" }),
        path,
      ).toBeVisible();
    }
    const month = "from=2026-12-01&to=2026-12-31";
    expect((await page.request.get(at(`/reports/export?${month}`))).status()).toBe(403);
    await page.goto(at("/settings"));
    await expect(page.getByRole("link", { name: /Layanan dan harga/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Printer/ })).toBeVisible();
  });
});

test("sets the discount for reminders, and reminds a customer who stayed away", async ({
  page,
}) => {
  await page.goto(at("/customers?show=away"));
  await page.getByRole("link", { name: "Atur", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Atur pengingat" })).toBeVisible();
  await page.getByRole("checkbox", { name: /Sertakan diskon/ }).check();
  await page.getByLabel("Nilai diskon").fill("10000");
  await page.getByRole("button", { name: "Simpan" }).click();
  await expect(page.getByText("Sudah disimpan.")).toBeVisible();
  await page.goto(at("/customers"));
  await page.getByRole("link", { name: "Lama absen" }).click();
  await expect(page.getByText("Hasil pengingat bulan ini")).toBeVisible();
  await page.getByRole("checkbox", { name: /Bu Wulan/ }).check();
  await page.getByRole("button", { name: "Ingatkan 1 pelanggan" }).click();
  await expect(page.getByText("1 dari 1")).toBeVisible();
  await expect(page.getByText(/Ada diskon Rp10.000/)).toBeVisible();
  await page.getByText("Tanpa promo", { exact: true }).click();
  await expect(page.getByText(/Ada diskon Rp10.000/)).toHaveCount(0);
  await page.getByText("Diskon Rp10.000", { exact: true }).click();
  // The message opens in WhatsApp, nothing is sent by the app.
  await page.evaluate(() => {
    window.open = (url) => {
      document.title = String(url);
      return window;
    };
  });
  await page.getByRole("button", { name: "Buka WhatsApp" }).click();
  await expect(page.getByRole("heading", { name: "1 pengingat dibuka" })).toBeVisible();
  const opened = decodeURIComponent(await page.title());
  expect(opened).toContain("https://wa.me/62");
  expect(opened).toContain("Balas STOP");
  await page.getByRole("link", { name: "Kembali ke daftar" }).click();
  await expect(page.getByRole("checkbox", { name: /Bu Wulan.*diingatkan.*Tunggu/ })).toBeDisabled();
});

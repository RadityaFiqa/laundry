import { expect, type Page, test } from "@playwright/test";
import { addOrder, at, fakePrinter, printed, stateOf } from "./helpers";

async function choose(page: Page, name: string, keys: string[], save: string) {
  await page.getByRole("link", { name: new RegExp(`^${name}`) }).click();
  for (const key of keys) await page.getByRole("button", { name: key, exact: true }).click();
  await page.getByRole("button", { name: save }).click();
  await expect(page).toHaveURL(at("/orders/new"));
}

test.describe(() => {
  test.use({ storageState: stateOf("cashier") });
  test("takes laundry in, with a deposit, receipt, labels, and a WhatsApp message", async ({
    page,
  }) => {
    await fakePrinter(page);
    await page.goto(at("/orders"));
    await page.getByRole("link", { name: "Nota baru" }).click();
    await page.getByRole("link", { name: /Pilih pelanggan/ }).click();
    await page.getByLabel("Nama", { exact: true }).fill("Bu Tini");
    await page.getByLabel("Nomor WhatsApp").fill("0812");
    await page.getByRole("button", { name: "Simpan pelanggan" }).click();
    await expect(page.getByText("Nomor kurang lengkap. Isi 10 sampai 13 angka.")).toBeVisible();
    await page.getByLabel("Nomor WhatsApp").fill("+62 812-3456-7890");
    await page.getByRole("button", { name: "Simpan pelanggan" }).click();
    await expect(page.getByText("0812-3456-7890")).toBeVisible();

    await choose(page, "Cuci setrika", ["3", "Koma", "2"], "Simpan berat");
    await choose(page, "Kemeja", ["2"], "Simpan jumlah");
    await choose(page, "Bed cover", ["1"], "Simpan jumlah");
    await page.reload(); // The draft survives.
    await expect(page.getByText("Rp75.600")).toBeVisible();
    await page.getByRole("link", { name: "Periksa nota" }).click();
    await page.getByRole("button", { name: "Tambah kantong" }).click();
    await page.getByRole("link", { name: "Bayar", exact: true }).click();
    await page.getByText("DP", { exact: true }).click();
    await page.getByRole("button", { name: "Rp40.000", exact: true }).click();
    await page.getByRole("button", { name: "Terima DP Rp40.000" }).click();

    await expect(page.getByRole("heading", { name: /Nota \d{4}-\d{3} tersimpan/ })).toBeVisible();
    await expect(page.getByText("Rp35.600")).toBeVisible();
    await page.getByRole("button", { name: "Cetak struk" }).click();
    await expect.poll(() => printed(page)).toContain("SISA                      35.600");
    await page.getByRole("button", { name: "Cetak 2 label kantong" }).click();
    await expect.poll(() => printed(page)).toContain("Kantong 2/2");
    const link = await page
      .getByRole("link", { name: "Kirim nota lewat WhatsApp" })
      .getAttribute("href");
    expect(link).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=Halo%20Bu%20Tini/);

    await page.getByRole("link", { name: "Selesai" }).click();
    await page.getByRole("link", { name: "Nota baru" }).click();
    await expect(page.getByText("0 layanan")).toBeVisible();
  });
});

test.describe(() => {
  test.use({ storageState: stateOf("owner") });
  test("moves laundry to a shelf and hands it over for the balance", async ({ page }) => {
    await fakePrinter(page);
    await page.goto(at("/orders"));
    await page.context().route("https://wa.me/**", (route) => route.fulfill({ body: "WhatsApp" }));
    const order = await addOrder(page);

    await page.goto(at(`/orders/${order.id}`));
    await page.getByText("Lewati tahap").click();
    await page.getByRole("button", { name: "Dikemas" }).click();
    await page.getByRole("link", { name: "Tandai siap" }).click();
    await page.getByText("B2", { exact: true }).click();
    const popup = page.waitForEvent("popup");
    await page.getByRole("button", { name: "Tandai siap, buka WhatsApp" }).click();
    expect((await popup).url()).toContain("sudah%20siap%20diambil");
    await expect(page).toHaveURL(at("/orders"));

    await page.getByRole("link", { name: "Pindai label" }).click();
    await page.getByRole("button", { name: "Ketik nomor nota" }).click();
    await page.getByLabel("Nomor nota").fill(order.number);
    await page.getByRole("button", { name: "Cari" }).click();
    await page.getByRole("button", { name: new RegExp(order.number) }).click();
    await page.getByRole("link", { name: "Serahkan cucian" }).click();
    await expect(page.getByText("Rak B2")).toBeVisible();
    await page.getByLabel("Uang diterima").fill("50000");
    await expect(page.getByText("Kembalian Rp26.000")).toBeVisible();
    await page.getByRole("button", { name: "Terima Rp24.000 dan serahkan" }).dblclick();
    await expect(page.getByRole("heading", { name: "Cucian sudah diserahkan" })).toBeVisible();
    await page.getByRole("button", { name: "Cetak bukti lunas" }).click();
    await expect.poll(() => printed(page)).toContain("LUNAS");

    await page.goto(at(`/orders/${order.id}`));
    await page.getByRole("button", { name: "Batalkan nota" }).click();
    await page.getByLabel("Alasan").fill("Salah catat");
    await page.getByRole("button", { name: "Batalkan nota" }).click();
    await expect(page.getByText("Dibatalkan oleh Raka")).toBeVisible();
  });
});

test.describe(() => {
  test.use({ storageState: stateOf("operator") });
  test("moves several orders and names the one that is held", async ({ page }) => {
    await page.goto(at("/orders"));
    await expect(page.getByRole("link", { name: "Nota baru" })).toHaveCount(0);
    await page.getByRole("link", { name: "Pilih beberapa" }).click();
    await page.getByText("Dicuci", { exact: true }).click();
    await expect(page.getByText("Rina, ditahan: Noda")).toBeVisible();
    await expect(page.getByRole("checkbox", { name: /Rina, ditahan/ })).toBeDisabled();
    await page.getByText("Diterima", { exact: true }).click();
    await page.getByRole("checkbox", { name: /Pak Andi/ }).check();
    await page.getByRole("button", { name: "Pindahkan ke Dicuci" }).click();
    await expect(page.getByText("1 pesanan dipindahkan.")).toBeVisible();
  });
});

test.describe(() => {
  test.use({ storageState: stateOf("cashier") });
  test("explains a dropped connection and keeps the order", async ({ page, context }) => {
    await page.goto(at("/orders"));
    const order = await addOrder(page);
    await page.goto(at(`/orders/${order.id}`));
    await context.setOffline(true);
    await page.getByRole("button", { name: "Lanjut ke Dicuci" }).click();
    await expect(page.getByText("Koneksi terputus. Coba lagi sebentar lagi.")).toBeVisible();
    await context.setOffline(false);
    await page.getByRole("button", { name: "Lanjut ke Dicuci" }).click();
    await expect(page.getByRole("button", { name: "Lanjut ke Dikeringkan" })).toBeVisible();
  });
});

import { expect, test } from "@playwright/test";
import { addOrder, completeOrder, stateOf } from "./helpers";

test.use({ storageState: stateOf("owner") });

test("shows the customer their laundry, takes feedback, and gives the discount", async ({
  page,
  browser,
}) => {
  await page.goto("/orders");
  const order = await addOrder(page);
  const context = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
  const phone = await context.newPage();
  await phone.goto(order.trackingUrl);
  await expect(phone.getByRole("heading", { name: "Cucian Anda sudah kami terima" })).toBeVisible();
  await expect(phone.getByText("Rp24.000").first()).toBeVisible();
  const html = await phone.content();
  for (const secret of ["Rina", "62811000000"]) expect(html).not.toContain(secret);
  await phone.getByRole("link", { name: "Lihat semua" }).click();
  await expect(phone.getByText("Hemat Rp20.000")).toBeVisible();
  await phone.goto(`${order.trackingUrl}/feedback`);
  await expect(phone.getByText("Feedback bisa diisi setelah cucian Anda terima.")).toBeVisible();

  await completeOrder(page, order.id, 24_000);
  await page.goto(`/orders/${order.id}/completed`);
  const message = await page
    .getByRole("link", { name: "Kirim pesan selesai" })
    .getAttribute("href");
  expect(decodeURIComponent(message ?? "")).toContain(`${order.trackingUrl}/feedback`);

  await phone.goto(order.trackingUrl);
  await phone.getByRole("link", { name: "Beri feedback" }).click();
  await phone.getByRole("radio", { name: "2 bintang" }).check();
  await phone.getByText("Kebersihan").click();
  await phone.getByLabel("Cerita singkat (opsional)").fill("Masih ada noda di kerah.");
  await phone.getByRole("button", { name: "Kirim feedback" }).click();
  await expect(phone.getByRole("heading", { name: "Diskon Rp5.000" })).toBeVisible();
  // Two stars get the same invitation as five.
  await context.route("https://www.google.com/**", (route) => route.fulfill({ body: "Maps" }));
  await phone.getByRole("link", { name: "Tulis ulasan di Google Maps" }).click();
  expect(await phone.evaluate(() => navigator.clipboard.readText())).toBe(
    "Masih ada noda di kerah.",
  );
  await phone.goto(`${order.trackingUrl}/feedback`);
  await expect(phone).toHaveURL(/sent$/);

  await page.goto("/feedback");
  await page.getByText("Perlu dihubungi", { exact: true }).first().click();
  await expect(page.getByText("Masih ada noda di kerah.")).toBeVisible();
  await page.getByRole("button", { name: "Sudah dihubungi" }).click();
  await expect(page.getByText("Tidak ada yang perlu dihubungi.")).toBeVisible();
  await context.close();

  // The discount appears by itself on the next order, and can be taken off.
  await page.goto("/orders/new/customer");
  await page.getByLabel("Cari pelanggan").fill("Rina");
  await page.getByRole("button", { name: /Rina/ }).click();
  await page.getByRole("link", { name: /^Cuci setrika/ }).click();
  await page.getByRole("button", { name: "4", exact: true }).click();
  await page.getByRole("button", { name: "Simpan berat" }).click();
  await page.getByRole("link", { name: "Periksa nota" }).click();
  await expect(page.getByText("-Rp5.000")).toBeVisible();
  await expect(page.getByText("Rp27.000")).toBeVisible();
  await page.getByRole("button", { name: "Lepas" }).click();
  await expect(page.getByText("-Rp5.000")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Pakai diskon atau paket" })).toBeVisible();
});

test("tells nothing about unknown codes and slows down guessing", async ({ request }) => {
  const headers = { "x-forwarded-for": "203.0.113.9" };
  const unknown = await request.get(`/t/${"a".repeat(22)}`, { headers });
  expect(unknown.status()).toBe(404);
  expect(await unknown.text()).toContain("Nota tidak ditemukan");
  const statuses = [];
  for (let i = 0; i < 61; i++)
    statuses.push(
      (await request.post("/api/trpc/feedback.submit", { headers, data: {} })).status(),
    );
  expect(statuses[0]).toBe(403); // No origin, so not from our own page.
  expect(statuses.at(-1)).toBe(429);
  expect((await request.get(`/t/${"a".repeat(22)}`, { headers })).status()).toBe(429);
});

test("creates a package and a discount", async ({ page }) => {
  await page.goto("/promotions/new");
  await page.getByText("Paket prabayar", { exact: true }).click();
  await page.getByLabel("Nama").fill("Paket 50 kilo");
  await page.getByLabel("Isi paket").fill("50");
  await page.getByLabel("Harga jual").fill("340000");
  await expect(page.getByLabel("Harga jual")).toHaveValue("Rp340.000");
  await page.getByLabel("Masa berlaku").fill("120");
  await expect(page.getByText("Rp60.000")).toBeVisible();
  await page.getByRole("button", { name: "Simpan paket" }).click();
  await expect(page.getByRole("link", { name: /Paket 50 kilo/ })).toBeVisible();

  await page.getByRole("link", { name: "Buat diskon atau paket" }).click();
  await page.getByLabel("Nama").fill("Bed cover hemat");
  await page.getByText("Rupiah", { exact: true }).click();
  await page.getByLabel("Besar potongan").fill("5000");
  await page.getByLabel("Berlaku untuk").selectOption({ label: "Bed cover" });
  await page.getByLabel("Mulai").fill("2099-01-04");
  await page.getByRole("button", { name: "Simpan diskon" }).click();
  await expect(
    page.getByRole("link", { name: /Bed cover hemat Rp5.000.*Terjadwal/ }),
  ).toBeVisible();
});

test("sells a package to a new customer, counts the income, and shows the quota", async ({
  page,
}) => {
  await page.goto("/orders");
  await page.getByRole("link", { name: "Pelanggan", exact: true }).click();
  await page.getByRole("link", { name: "Tambah pelanggan paket" }).click();
  await page.getByLabel("Nama", { exact: true }).fill("Bu Kartika");
  await page.getByLabel("Nomor WhatsApp").fill("0812-0000-0555");
  await page.getByRole("button", { name: "Simpan pelanggan" }).click();
  await expect(page.getByText("Bu Kartika")).toBeVisible();
  await page.getByRole("radio", { name: /Paket 20 kilo/ }).check();
  await page.getByText("QRIS", { exact: true }).click();
  await page.getByRole("button", { name: "Terima Rp140.000" }).click();
  await expect(page.getByRole("heading", { name: /tersimpan/ })).toBeVisible();
  await expect(page.getByText("Bayar QRIS")).toBeVisible();

  await page.getByRole("link", { name: "Selesai" }).click();
  await page.getByText("Punya paket", { exact: true }).click();
  await page.getByRole("link", { name: /Bu Kartika.*Sisa 20 kg/ }).click();
  await expect(page.getByText("Aktif", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Ubah" }).click();
  await page.getByLabel("Nama").fill("Ibu Kartika");
  await page.getByRole("button", { name: "Simpan" }).click();
  await expect(page.getByRole("heading", { name: "Ibu Kartika" })).toBeVisible();

  await page.goto("/reports");
  await expect(page.getByText(/^Paket prabayar/)).toBeVisible();
});

test("reminds a customer who stayed away, with a promo", async ({ page, context }) => {
  await context.route("https://wa.me/**", (route) => route.fulfill({ body: "WhatsApp" }));
  await page.goto("/customers");
  await page.getByText("Lama tidak cuci", { exact: true }).click();
  await page.getByText("90 hari", { exact: true }).click();
  await expect(page.getByText(/^Tidak ada\./)).toBeVisible();
  await page.getByText("30 hari", { exact: true }).click();
  await page.getByRole("link", { name: /Bu Wulan.*Ingatkan/ }).click();
  await expect(page.getByText(/^Halo Bu Wulan/)).toBeVisible();
  await page.getByRole("radio", { name: /Akhir tahun 10%/ }).check();
  await expect(page.getByText(/diskon 10%/)).toBeVisible();
  const opened = context.waitForEvent("page");
  await page.getByRole("button", { name: "Buka WhatsApp" }).click();
  const whatsapp = await opened;
  await whatsapp.waitForURL(/wa\.me/);
  expect(decodeURIComponent(whatsapp.url())).toContain("628110000099?text=Halo Bu Wulan");
  await expect(page).toHaveURL(/show=lapsed/);
  await expect(page.getByRole("link", { name: /Bu Wulan.*terakhir/ })).toBeVisible();
});

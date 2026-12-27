import { expect, test } from "@playwright/test";
import { addOrder, at, completeOrder, SHOP, stateOf } from "./helpers";

test.use({ storageState: stateOf("owner") });

test("shows the customer their laundry, takes feedback, and gives the discount", async ({
  page,
  browser,
}) => {
  await page.goto(at("/orders"));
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
  await page.goto(at(`/orders/${order.id}/completed`));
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

  await page.goto(at("/feedback"));
  await page.getByText("Perlu dihubungi", { exact: true }).first().click();
  await expect(page.getByText("Masih ada noda di kerah.")).toBeVisible();
  await page.getByRole("button", { name: "Sudah dihubungi" }).click();
  await expect(page.getByText("Tidak ada yang perlu dihubungi.")).toBeVisible();
  await context.close();

  // The discount appears by itself on the next order, and can be taken off.
  await page.goto(at("/orders/new/customer"));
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
  await expect(page.getByRole("button", { name: "Pakai diskon" })).toBeVisible();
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
  await page.goto(at("/promotions/new"));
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

test("sells a package, pays an order with its kilos, and buys more when it runs short", async ({
  page,
  browser,
}) => {
  await page.goto(at("/orders"));
  await page.getByRole("link", { name: "Pelanggan", exact: true }).click();
  await page.getByRole("link", { name: "Tambah", exact: true }).click();
  await page.getByLabel("Nama", { exact: true }).fill("Bu Kartika");
  await page.getByLabel("Nomor WhatsApp").fill("0812-0000-0555");
  await page.getByLabel("Catatan").fill("Pewangi lembut");
  await page.getByRole("button", { name: "Simpan pelanggan" }).click();
  await expect(page.getByRole("heading", { name: "Bu Kartika" })).toBeVisible();
  await expect(page.getByText("Pewangi lembut")).toBeVisible();
  await page.getByRole("link", { name: "Jual paket" }).click();
  await page.getByRole("radio", { name: /Paket 20 kilo/ }).check();
  await expect(page.getByText("Pelanggan hemat")).toBeVisible();
  await page.getByRole("link", { name: "Lanjut bayar" }).click();
  await page.getByText("QRIS", { exact: true }).click();
  await page.getByRole("button", { name: "Terima Rp140.000" }).click();
  await expect(page.getByRole("heading", { name: /tersimpan/ })).toBeVisible();
  await expect(page.getByText("Bayar QRIS")).toBeVisible();

  await page.goto(at("/customers"));
  await page.getByLabel("Cari pelanggan").fill("0812-0000-0555");
  await page.getByRole("link", { name: /Bu Kartika.*1 nota, hari ini.*Paket 20 kg/ }).click();
  await expect(page.getByText("dari 20 kg")).toBeVisible();

  // 18.6 kg of the 20 go to the first order, together with two shirts.
  const weigh = async (keys: string[]) => {
    await page.getByRole("link", { name: /^Cuci setrika/ }).click();
    for (const key of keys) await page.getByRole("button", { name: key, exact: true }).click();
    await page.getByRole("button", { name: "Simpan berat" }).click();
  };
  await page.getByRole("button", { name: "Nota baru" }).click();
  await expect(page.getByText("Paket 20 kilo, sisa 20 kg")).toBeVisible();
  await expect(page.getByRole("link", { name: /Cuci setrika.*Pakai paket/ })).toBeVisible();
  await weigh(["1", "8", "Koma", "6"]);
  await page.getByRole("link", { name: /^Kemeja/ }).click();
  await page.getByRole("button", { name: "2", exact: true }).click();
  await page.getByRole("button", { name: "Simpan jumlah" }).click();
  await expect(page.getByText("18,6 kg dari paket")).toBeVisible();
  await expect(page.getByText("Rp20.000", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Periksa nota" }).click();
  await expect(page.getByText("Dibayar paket, 18,6 kg")).toBeVisible();
  // Switched off everything is paid, and on again it is not.
  const pay = page.getByRole("checkbox", { name: /Pakai Paket 20 kilo/ });
  await pay.uncheck();
  await expect(page.getByText("Rp168.800").last()).toBeVisible();
  await pay.check();
  await expect(page.getByText("Dibayar paket, 18,6 kg")).toBeVisible();
  await page.getByRole("button", { name: "Bayar nanti" }).click();
  await expect(page.getByRole("heading", { name: /tersimpan/ })).toBeVisible();

  // 1.4 kg left for 3 kg: a new package on the same order covers the rest.
  await page.goto(at("/customers?show=package"));
  await expect(page.getByText("Hampir habis")).toBeVisible();
  await page.getByRole("link", { name: /Bu Kartika/ }).click();
  await expect(page.getByText("-18,6 kg")).toBeVisible();
  const reminder = await page
    .getByRole("link", { name: "Kirim sisa kuota lewat WhatsApp" })
    .getAttribute("href");
  expect(decodeURIComponent(reminder ?? "")).toContain("sisa 1,4 kg dari 20 kg");
  await page.getByRole("link", { name: "Bu Kartika" }).click();
  await page.getByRole("button", { name: "Nota baru" }).click();
  await weigh(["3"]);
  await page.getByRole("link", { name: "Periksa nota" }).click();
  await expect(page.getByText("Kuota kurang 1,6 kg")).toBeVisible();
  await expect(page.getByText("0 kg, paket habis")).toBeVisible();
  await page.getByRole("radio", { name: /Beli Paket 20 kilo.*Sisa menjadi 18,4 kg/ }).check();
  await expect(page.getByText("Dibayar paket, 3 kg")).toBeVisible();
  await page.getByRole("link", { name: "Bayar", exact: true }).click();
  await page.getByRole("button", { name: "Terima Rp140.000" }).click();
  await expect(page.getByRole("heading", { name: /tersimpan/ })).toBeVisible();

  // The customer sees the kilos on their own page, without their name.
  const id = page.url().split("/").at(-2) ?? "";
  const input = encodeURIComponent(JSON.stringify({ shop: SHOP, id }));
  const detail = await (await page.request.get(`/api/trpc/orders.detail?input=${input}`)).json();
  const phone = await (await browser.newContext()).newPage();
  await phone.goto(detail.result.data.trackingUrl);
  await expect(phone.getByText("Paket 20 kilo Anda").first()).toBeVisible();
  await expect(phone.getByText("18,4 kg", { exact: true })).toBeVisible();
  await expect(phone.getByText(/Nota ini memakai 1,4 kg/)).toBeVisible();
  expect(await phone.content()).not.toContain("Kartika");
  await phone.context().close();

  await page.goto(at("/reports"));
  await expect(page.getByText(/^Paket prabayar/)).toBeVisible();
});

test("changes a customer, and erases one without unfinished business", async ({ page }) => {
  await page.goto(at("/customers/new"));
  await page.getByLabel("Nama", { exact: true }).fill("Bu Tuti");
  await page.getByLabel("Nomor WhatsApp").fill("0812-0000-0556");
  await page.getByRole("button", { name: "Simpan pelanggan" }).click();
  await expect(page.getByRole("heading", { name: "Bu Tuti" })).toBeVisible();
  await page.getByRole("link", { name: "Ubah" }).click();
  await expect(page.getByRole("heading", { name: "Ubah pelanggan" })).toBeVisible();
  await page.getByLabel("Nomor WhatsApp").fill("0811-0000-000");
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page.getByText("Bu Lestari")).toBeVisible();
  await page.getByLabel("Nama", { exact: true }).fill("Ibu Tuti");
  await page.getByLabel("Nomor WhatsApp").fill("0812-0000-0557");
  await page.getByRole("checkbox", { name: /Boleh dikirimi pengingat/ }).uncheck();
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page.getByRole("heading", { name: "Ibu Tuti" })).toBeVisible();
  await expect(page.getByText("Tanpa pengingat")).toBeVisible();

  await page.getByRole("link", { name: "Ubah" }).click();
  await page.getByRole("button", { name: "Hapus data pelanggan" }).click();
  await page.getByRole("button", { name: "Hapus data", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pelanggan", exact: true })).toBeVisible();
  await page.getByLabel("Cari pelanggan").fill("Tuti");
  await expect(page.getByText("Tidak ada yang cocok.")).toBeVisible();
});

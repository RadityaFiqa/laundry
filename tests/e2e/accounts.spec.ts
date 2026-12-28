import { type Browser, expect, type Page, test } from "@playwright/test";
import { at, stateOf, submitPassword, totp } from "./helpers";
import { openMailbox } from "./mailbox";

test.use({ storageState: stateOf("owner") });
test.describe.configure({ mode: "serial" });

let mailbox: Awaited<ReturnType<typeof openMailbox>>;
test.beforeAll(async () => {
  mailbox = await openMailbox();
});
test.afterAll(() => mailbox.close());

const newPhone = async (browser: Browser) =>
  (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
const linkTo = async (email: string, path: string) => {
  await expect.poll(() => mailbox.linkTo(email, path)).not.toBeNull();
  return mailbox.linkTo(email, path) ?? "";
};

test("registers a laundry and opens its first branch", async ({ browser }) => {
  const page = await newPhone(browser);
  await page.goto("/login");
  await page.getByRole("link", { name: "Daftarkan di sini" }).click();
  await page.getByLabel("Nama laundry").fill("Bersih Jaya");
  await page.getByLabel("WhatsApp laundry").fill("0812-0000-1111");
  await page.getByLabel("Nama Anda").fill("Tono");
  await page.getByLabel("Email").fill("tono@bersih.id");
  await page.getByLabel("Kata sandi", { exact: true }).fill("cuci bersih wangi");
  await page.getByRole("button", { name: "Daftarkan laundry" }).click();
  await expect(page.getByRole("heading", { name: "Terima kasih sudah mendaftar" })).toBeVisible();
  // The email only says so. Its link goes to the page to sign in.
  await expect.poll(() => mailbox.has("tono@bersih.id", "panda.png")).toBe(true);
  await page.getByRole("link", { name: "Masuk" }).click();
  await page.getByLabel("Email").fill("tono@bersih.id");
  await page.getByLabel("Kata sandi", { exact: true }).fill("cuci bersih wangi");
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page.getByRole("heading", { name: "Pesanan" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Bersih Jaya/ })).toBeVisible();

  // Another laundry's branch looks like one that does not exist.
  expect((await page.goto(at("/orders")))?.status()).toBe(404);

  // The next branch opens on its own hours, and the menu on top switches between them.
  await page.goto("/shops/new");
  await page.getByLabel("Nama cabang").fill("Cabang Barat");
  await page.getByLabel("WhatsApp cabang").fill("0812-0000-2222");
  await page.getByRole("button", { name: "Simpan cabang" }).click();
  await expect(page.getByRole("heading", { name: "Jam buka" })).toBeVisible();
  await page.getByRole("checkbox", { name: "Minggu" }).uncheck();
  await page.getByRole("button", { name: "Simpan jam buka" }).click();
  await expect(page.getByText("Jam buka tersimpan.")).toBeVisible();
  await page.getByRole("link", { name: "Kembali" }).click();
  await page.getByRole("button", { name: /Cabang Barat/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: /^Bersih Jaya/ })
    .click();
  await expect(page.getByRole("button", { name: /Bersih Jaya/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pengaturan" })).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: /Cabang Barat/ })).toBeVisible();
});

async function approve(owner: Page, name: string, branch: string) {
  await owner.goto(at("/settings/employees"));
  await owner.getByRole("link", { name: new RegExp(`${name}.*Periksa`) }).click();
  await expect(owner.getByRole("heading", { name: "Pendaftaran baru" })).toBeVisible();
  await owner.getByText("Kasir", { exact: true }).click();
  await owner.getByRole("checkbox", { name: branch }).check();
  await owner.getByRole("button", { name: "Setujui" }).click();
  await expect(owner.getByText(`Raka menyetujui ${name}`)).toBeVisible();
}

test("an employee joins, is approved for one branch, and protects the account", async ({
  page: owner,
  browser,
}) => {
  await owner.goto(at("/settings/employees/invite"));
  const link = await owner.getByText(/\/join\//).innerText();

  const page = await newPhone(browser);
  await page.goto(link);
  await page.getByLabel("Nama", { exact: true }).fill("Dina");
  await page.getByLabel("Email").fill("dina@contoh.id");
  await page.getByLabel("Kata sandi", { exact: true }).fill("kopi susu tiap pagi");
  await page.getByRole("button", { name: "Daftar" }).click();
  await expect(page.getByRole("heading", { name: "Pendaftaran terkirim" })).toBeVisible();
  await submitPassword(page, "dina@contoh.id", "kopi susu tiap pagi");
  await expect(page.getByText("menunggu persetujuan Pemilik")).toBeVisible();

  await approve(owner, "Dina", "Cabang Timur");
  await submitPassword(page, "dina@contoh.id", "kopi susu tiap pagi");
  await expect(page.getByRole("heading", { name: "Pesanan" })).toBeVisible();
  await expect(page.getByText("Cabang Timur")).toBeVisible();
  const mine = new URL(page.url()).pathname.replace("/orders", "");
  expect((await page.goto(at("/orders")))?.status()).toBe(404);
  await page.goto(`${mine}/settings/employees`);
  await expect(page.getByRole("heading", { name: "Halaman tidak ditemukan" })).toBeVisible();
  expect((await page.request.get("/api/trpc/employees.team")).status()).toBe(403);

  // Two-step verification is a choice, and one code turns it on.
  await page.goto(`${mine}/settings/security`);
  await expect(page.getByText("Tidak aktif")).toBeVisible();
  await expect(page.getByText("Disarankan untuk Pemilik")).toHaveCount(0);
  await page.getByRole("link", { name: "Aktifkan" }).click();
  const uri = await page
    .getByRole("link", { name: "Buka Google Authenticator" })
    .getAttribute("href");
  await page
    .getByLabel("Enam angka")
    .fill(totp(new URL(uri ?? "").searchParams.get("secret") ?? ""));
  await page.getByRole("button", { name: "Aktifkan" }).click();
  const codes = page.getByRole("list", { name: "Kode cadangan" }).getByRole("listitem");
  await expect(codes).toHaveCount(10);
  const [first = "", second = ""] = await codes.allInnerTexts();
  await page.getByRole("button", { name: "Sudah saya simpan" }).click();
  await expect(page.getByText("Sisa 10 kode cadangan")).toBeVisible();

  // The phone is gone: a recovery code opens the account, another one turns it off.
  await submitPassword(page, "dina@contoh.id", "kopi susu tiap pagi");
  await page.getByRole("button", { name: "HP hilang? Pakai kode cadangan" }).click();
  await page.getByLabel("Kode cadangan").fill(first.toLowerCase());
  await page.getByRole("button", { name: "Verifikasi" }).click();
  await expect(page.getByText("Sisa kode cadangan: 9.")).toBeVisible();
  await page.getByRole("button", { name: "Lanjut" }).click();
  await expect(page.getByRole("heading", { name: "Pesanan" })).toBeVisible();
  await page.goto(`${mine}/settings/security`);
  await page.getByRole("button", { name: "Matikan" }).click();
  await page.getByLabel("Kata sandi sekarang").fill("kopi susu tiap pagi");
  await page.getByLabel("Kode dari Google Authenticator").fill(second);
  await page.getByRole("button", { name: "Matikan" }).click();
  await expect(page.getByText("Tidak aktif")).toBeVisible();
});

test("a forgotten password is replaced through the email, once", async ({ browser }) => {
  const page = await newPhone(browser);
  // Registered above. The shared accounts would lose the sessions that other tests use.
  const email = "tono@bersih.id";
  await page.goto("/login");
  await page.getByRole("link", { name: "Lupa kata sandi?" }).click();
  await expect(page.getByRole("heading", { name: "Lupa kata sandi?" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Kirim tautan" }).click();
  await expect(page.getByRole("heading", { name: "Periksa email Anda" })).toBeVisible();
  const link = await linkTo(email, "/set-password");
  const save = async () => {
    await page.goto("/login");
    await page.goto(link);
    await page.getByLabel("Kata sandi baru").fill("sepatu merah di rak");
    await page.getByRole("button", { name: "Simpan kata sandi" }).click();
  };
  await save();
  await expect(page.getByRole("heading", { name: "Kata sandi tersimpan" })).toBeVisible();
  await save();
  await expect(page.getByText("Tautan sudah dipakai atau kedaluwarsa.")).toBeVisible();
  await submitPassword(page, email, "sepatu merah di rak");
  await expect(page.getByRole("heading", { name: "Pilih cabang" })).toBeVisible();
});

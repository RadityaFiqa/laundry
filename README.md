# LaundryKu

Aplikasi POS laundry dan halaman lacak pelanggan: Next.js 16, tRPC 11, React Query 5, Drizzle, PostgreSQL.

## Menjalankan

Perlu Node.js 22 atau lebih baru, pnpm 10, dan PostgreSQL 16 atau lebih baru.

```bash
pnpm install
docker compose up -d          # atau pakai PostgreSQL Anda sendiri
cp .env.example .env          # isi TOTP_ENCRYPTION_KEY: openssl rand -base64 32
pnpm run db:migrate
pnpm run db:seed               # mencetak email, kata sandi, dan kunci Google Authenticator contoh
pnpm run dev
```

Buka http://localhost:3000. Memakai port lain? Samakan `APP_ORIGIN` di `.env`, karena server menolak login dari alamat yang berbeda. Masukkan kunci dari `db:seed` ke Google Authenticator untuk mendapat kode.

`db:seed` hanya untuk database pengembangan yang masih kosong. Laundry sungguhan mendaftar di `/register`: isi nama laundry, WhatsApp, dan email, lalu buka tautan di email. Selama pengembangan, email dicetak ke terminal. Server tanpa email memakai `pnpm run owner:create`, yang membuat laundry, cabang pertama, dan akun Pemilik.

| Isi `.env`                                          | Untuk                                                                                                                                                  |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`, `APP_ORIGIN`, `TOTP_ENCRYPTION_KEY` | Wajib                                                                                                                                                  |
| `SMTP_URL`, `MAIL_FROM`                             | Mengirim email pendaftaran dan reset kata sandi. Tanpa ini, di server pendaftaran tertutup dan kata sandi hanya bisa diganti lewat tautan dari Pemilik |

## Mengubah database

Setiap perubahan `src/server/db/schema.ts` menjadi migrasi baru lewat `pnpm run db:generate`. Sebelum menerapkannya pada database yang berisi data toko, ikuti "Pindah ke banyak cabang" di `docs/panduan/pemasangan.md`: hentikan aplikasi, `db:backup`, `db:rehearse`, lalu `db:migrate`.

## Tes

```bash
pnpm run check
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres pnpm run test:integration
pnpm run test:e2e
```

Tes alur memakai aplikasi yang berjalan dengan database yang baru diisi `db:seed`. Jalankan aplikasinya dengan `SMTP_URL=smtp://127.0.0.1:2525` dan `MAIL_FROM=laundryku@contoh.id`, karena tes menerima emailnya sendiri di port itu. Isi variabel berikut dari keluaran `db:seed`:

| Variabel                   | Isi                                              |
| -------------------------- | ------------------------------------------------ |
| `E2E_PASSWORD`, `E2E_TOTP` | Kata sandi dan kunci Google Authenticator contoh |
| `E2E_SHOP`, `E2E_SHOP2`    | Kode dua cabang, bagian sesudah `/s/`            |
| `E2E_TRACK`                | Alamat halaman lacak, `/t/...`                   |

Untuk tes alur, jalankan `pnpm exec playwright install chromium` sekali, atau isi `CHROME_PATH`.

## Uji printer dan kamera

Halaman `/dev/devices` hanya ada saat `pnpm run dev`. Kamera dan Web Serial butuh HTTPS atau localhost, jadi cara termudah dari HP Android adalah lewat kabel USB:

1. Di HP, nyalakan Opsi pengembang dan USB debugging, sambungkan kabel, lalu setujui komputer ini.
2. Pasangkan printer di pengaturan Bluetooth HP.
3. Di komputer, jalankan `pnpm run dev`, lalu `adb reverse tcp:3000 tcp:3000`.
4. Di Chrome HP, buka `http://localhost:3000/dev/devices`.

Web Serial untuk printer Bluetooth butuh Chrome Android 138 atau lebih baru. RawBT perlu dipasang dulu dari Play Store.

## Yang sudah jalan

Semua fitur Rilis 1 di `docs/features.md`, termasuk banyak laundry dan cabang, pendaftaran, jam buka per hari, pelanggan, paket prabayar, dan pengingat. Keadaannya ada di `docs/progress-phase-2.md`. Cetak struk, cetak label, dan pindai label dicoba di printer dan HP asli pada tahap 0 (27 Des 2026), sebelum fase 2. Alur lengkapnya masih perlu dicoba di toko, lihat `docs/panduan/uji-toko.md`.

## Panduan

| Untuk                                   | Berkas                       |
| --------------------------------------- | ---------------------------- |
| Kasir dan petugas                       | `docs/panduan/kasir.md`      |
| Pemilik                                 | `docs/panduan/pemilik.md`    |
| Uji berdampingan dengan nota kertas     | `docs/panduan/uji-toko.md`   |
| Memasang di server, cadangan, pemulihan | `docs/panduan/pemasangan.md` |

## Catatan

`pnpm audit` melaporkan peringatan sedang pada `esbuild` lama yang dibawa `drizzle-kit`. Alat itu hanya dipakai saat pengembangan dan tidak ikut ke server.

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

`db:seed` hanya untuk database pengembangan yang masih kosong. Untuk toko sungguhan, pakai dua perintah ini sebagai gantinya:

```bash
pnpm run shop:setup            # data toko, layanan, dan harga dari scripts/shop-data.ts
pnpm run owner:create          # akun Pemilik pertama
```

Data toko di `scripts/shop-data.ts` masih contoh. Ubah di sana sebelum menjalankannya, atau lewat **Pengaturan** sesudahnya.

## Tes

```bash
pnpm run check
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres pnpm run test:integration
E2E_PASSWORD=... E2E_TOTP=... pnpm run test:e2e   # nilai dari db:seed yang baru dijalankan
```

Untuk tes alur, jalankan `pnpm exec playwright install chromium` sekali, atau isi `CHROME_PATH`.

## Uji printer dan kamera

Halaman `/dev/devices` hanya ada saat `pnpm run dev`. Kamera dan Web Serial butuh HTTPS atau localhost, jadi cara termudah dari HP Android adalah lewat kabel USB:

1. Di HP, nyalakan Opsi pengembang dan USB debugging, sambungkan kabel, lalu setujui komputer ini.
2. Pasangkan printer di pengaturan Bluetooth HP.
3. Di komputer, jalankan `pnpm run dev`, lalu `adb reverse tcp:3000 tcp:3000`.
4. Di Chrome HP, buka `http://localhost:3000/dev/devices`.

Web Serial untuk printer Bluetooth butuh Chrome Android 138 atau lebih baru. RawBT perlu dipasang dulu dari Play Store.

## Yang sudah jalan

Semua fitur Rilis 1 di `docs/features.md`. Cetak struk, cetak label, dan pindai label sudah dicoba di printer dan HP asli pada tahap 0 (27 Des 2026). Alur lengkapnya masih perlu dicoba di toko, lihat `docs/panduan/uji-toko.md`.

## Panduan

| Untuk                                   | Berkas                       |
| --------------------------------------- | ---------------------------- |
| Kasir dan petugas                       | `docs/panduan/kasir.md`      |
| Pemilik                                 | `docs/panduan/pemilik.md`    |
| Uji berdampingan dengan nota kertas     | `docs/panduan/uji-toko.md`   |
| Memasang di server, cadangan, pemulihan | `docs/panduan/pemasangan.md` |

## Catatan

`pnpm audit` melaporkan peringatan sedang pada `esbuild` lama yang dibawa `drizzle-kit`. Alat itu hanya dipakai saat pengembangan dan tidak ikut ke server.

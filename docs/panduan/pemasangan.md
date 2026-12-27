# Memasang di server, cadangan, dan pemulihan

Perlu satu server Linux (2 GB RAM cukup untuk satu toko) di Jakarta atau Singapura, dengan Docker dan rclone. Arahkan DNS `laundryku-solo.my.id` ke alamat server, dan buka hanya port 80, 443, dan SSH.

## Pertama kali

```bash
cd deploy
cp .env.example .env && chmod 600 .env     # isi semua nilainya
docker compose up -d --build
docker compose run --rm migrate pnpm run shop:setup
docker compose run --rm migrate pnpm run owner:create
curl https://laundryku-solo.my.id/api/health      # {"ok":true}
```

Simpan `TOTP_ENCRYPTION_KEY` di pengelola kata sandi, terpisah dari cadangan database. Tanpa kunci itu, Google Authenticator semua karyawan harus dipasang ulang setelah pemulihan.

Data yang sudah Anda isi di database percobaan tidak ikut pindah. Bila perlu dibawa, pulihkan dump-nya ke server baru sebelum menjalankan `shop:setup`.

## Versi baru

```bash
BUILD_ID=$(git rev-parse --short HEAD) docker compose up -d --build
```

Cadangkan dulu dengan `./backup.sh`. Migrasi berjalan sebelum versi baru menyala, dan HP kasir menawarkan **Muat ulang**.

## Cadangan tiap malam

1. Jalankan `rclone config`. Buat remote ke penyimpanan di luar server, lalu remote jenis `crypt` di atasnya, karena isinya data pelanggan.
2. Isi `BACKUP_REMOTE` di `.env`, misalnya `cadangan-laundryku:harian`.
3. Coba sekali: `./backup.sh`.
4. Pasang jadwalnya dengan `crontab -e`:

```
CRON_TZ=Asia/Jakarta
30 1 * * * /opt/laundryku/deploy/backup.sh >> /var/log/laundryku-backup.log 2>&1
```

Cadangan yang lebih tua dari 30 hari dihapus sendiri. Isi `BACKUP_PING_URL` dengan alamat dari layanan pemantau, supaya Anda diberi tahu bila cadangan tidak berjalan. Pantau juga `/api/health` dari luar.

## Memulihkan

Coba sebulan sekali, ke database baru yang tidak mengganggu toko:

```bash
rclone ls cadangan-laundryku:harian
./restore.sh laundryku-2026-12-27-0130.dump laundryku_uji
docker compose exec db dropdb -U laundryku laundryku_uji      # setelah angkanya diperiksa
```

Bila server hilang: pasang server baru dengan `.env` yang sama, tetapi jalankan `docker compose up -d db` saja. Pulihkan ke `laundryku_pulih`, lalu ganti nama databasenya:

```bash
docker compose exec db psql -U laundryku -d postgres -c 'alter database laundryku rename to laundryku_kosong'
docker compose exec db psql -U laundryku -d postgres -c 'alter database laundryku_pulih rename to laundryku'
docker compose up -d --build
```

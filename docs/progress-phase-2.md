# Kemajuan fase 2

Diperbarui setiap kali satu bagian selesai. Pekerjaan ada di branch `phase-2`, satu commit per bagian.

## Hasil awal, sebelum fase 2 ditulis

- `pnpm run check`: gagal di pemeriksaan tipe. Berkas awal fase 2 (banyak cabang) tercampur dengan kode satu toko dari fase 1.
- Tes integrasi: tidak bisa dijalankan sampai tipenya benar. Sebelum berkas awal fase 2 masuk, 50 tes unit, 53 tes integrasi, dan 23 alur Chrome lulus.

## Keadaan tiap bagian

| Bagian | Saat dimulai | Sekarang |
| --- | --- | --- |
| Mode gelap dan contoh isian | Belum ada | Selesai |
| A. Banyak laundry dan cabang | Perlu dilengkapi: hak akses ada, tabel dan layar belum | Selesai |
| B. Pendaftaran dan akun | Belum ada | Kode ada, sedang diperiksa |
| C. Verifikasi 2 langkah opsional | Perlu dilengkapi: sebelumnya wajib | Kode ada, sedang diperiksa |
| D. Jam buka per hari | Perlu dilengkapi: aturannya ada, layar dan nota belum | Layar ada, tanggal siap belum |
| E. Kelola pelanggan | Perlu dilengkapi | Belum |
| F. Paket prabayar | Perlu dilengkapi: jual dan pakai sudah ada, aturan kuota kurang belum | Belum |
| G. Ajak pelanggan kembali | Perlu dilengkapi | Belum |

## Keputusan

- Pengaturan tidak memakai pilihan cabang per layar. Nama cabang di atas layar membuka menu pindah cabang, dan isi Pengaturan mengikuti cabang yang dibuka. Layar 62 bagian "Harga cabang" karena itu tidak dibuat.
- Commit bagian A juga memuat kode akun dari bagian B dan C, karena sesi dan hak cabang tidak bisa dikompilasi terpisah.
- Nilai awal pengingat: lama tidak mencuci 60 hari, jarak 30 hari, diskon Rp10.000, berlaku 30 hari. Semuanya diubah di Pengaturan.
- Tanpa `SMTP_URL`, email dicetak ke terminal selama pengembangan.

## Menerapkan migrasi

Lihat `docs/panduan/pemasangan.md`, bagian "Pindah ke banyak cabang".

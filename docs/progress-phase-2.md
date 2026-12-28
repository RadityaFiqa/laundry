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
| B. Pendaftaran dan akun | Belum ada | Selesai |
| C. Verifikasi 2 langkah opsional | Perlu dilengkapi: sebelumnya wajib | Selesai |
| D. Jam buka per hari | Perlu dilengkapi: aturannya ada, layar dan nota belum | Selesai |
| E. Kelola pelanggan | Perlu dilengkapi | Selesai |
| F. Paket prabayar | Perlu dilengkapi: jual dan pakai sudah ada, aturan kuota kurang belum | Selesai |
| G. Ajak pelanggan kembali | Perlu dilengkapi | Selesai |

## Keputusan

- Pengaturan tidak memakai pilihan cabang per layar. Nama cabang di atas layar membuka menu pindah cabang, dan isi Pengaturan mengikuti cabang yang dibuka. Layar 62 bagian "Harga cabang" karena itu tidak dibuat.
- Commit bagian A juga memuat kode akun dari bagian B dan C, karena sesi dan hak cabang tidak bisa dikompilasi terpisah.
- Pendaftaran hanya meminta nama laundry; cabang pertama memakai nama yang sama dan bisa diganti di Pengaturan. Akun langsung aktif tanpa membuka tautan, dan email hanya berisi ucapan selamat. Ini berbeda dari gambar layar 50.
- Nilai awal pengingat: lama tidak mencuci 60 hari, jarak 30 hari, diskon Rp10.000, berlaku 30 hari. Semuanya diubah di Pengaturan.
- Tanpa `SMTP_URL`, email dicetak ke terminal selama pengembangan.

- Pengingat ditolak server bila pelanggan baru datang, masih punya cucian atau paket, menolak pengingat, atau baru diingatkan. Batas 20 sehari dihitung per cabang.

## Hasil akhir

- `pnpm run check`: lulus, 95 tes unit.
- Tes integrasi: 103 lulus. Alur Chrome: 27 lulus pada build produksi.
- `pnpm run db:rehearse` pada salinan database berjalan: semua angka tetap sama. Migrasinya belum diterapkan.
- Belum dicoba: printer dan HP asli sesudah fase 2, pengiriman email sungguhan, pemasangan di server.

## Menerapkan migrasi

Lihat `docs/panduan/pemasangan.md`, bagian "Pindah ke banyak cabang".

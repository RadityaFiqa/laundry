# Prompt membangun PWA LaundryKu

Buka folder ini dengan Claude Code, lalu tempel **Prompt pembuka**. Setelah itu tempel prompt tahap satu per satu. Mulai percakapan baru untuk tiap tahap, supaya konteksnya tetap bersih.

## Isi dulu

Ganti tanda kurung siku sebelum mulai. Yang belum tahu boleh dibiarkan, dan Claude akan memakai penanda.

| Data                             | Isi                   |
| -------------------------------- | --------------------- |
| Merek dan tipe printer           | [PRINTER]             |
| HP kasir dan versi Android       | [HP]                  |
| Nomor WhatsApp toko              | [NOMOR WHATSAPP]      |
| Alamat dan jam buka              | [ALAMAT], [JAM BUKA]  |
| Tautan ulasan Google Maps        | [TAUTAN GOOGLE MAPS]  |
| Diskon feedback dan masa berlaku | [Rp10.000], [30 hari] |
| Layanan, harga, lama pengerjaan  | [DAFTAR LAYANAN]      |
| Domain                           | [DOMAIN]              |

## Prompt pembuka

```text
Kamu melanjutkan LaundryKu, PWA kasir laundry untuk satu toko beserta halaman lacak pelanggan.

Baca lebih dulu, berurutan: CLAUDE.md, docs/features.md, docs/architecture.md, docs/design-system/README.md, docs/screens/README.md, lalu kode di src/modules/orders, src/features/orders, dan src/server/trpc. Kode itu adalah contoh pola yang harus ditiru.

Data toko:
- Printer: [PRINTER]. HP kasir: [HP].
- WhatsApp: [NOMOR WHATSAPP]. Alamat: [ALAMAT]. Jam buka: [JAM BUKA].
- Ulasan Google Maps: [TAUTAN GOOGLE MAPS].
- Diskon feedback: [Rp10.000], berlaku [30 hari].
- Layanan: [DAFTAR LAYANAN].
- Domain: [DOMAIN]. Zona waktu: Asia/Jakarta.

Cara kerja:
1. Kerjakan hanya tahap yang saya sebut. Fitur bertanda Rilis 2 atau Nanti jangan dibuat.
2. Sebelum menulis kode, sebutkan rencana singkat: tabel, prosedur tRPC, layar, dan tes.
3. Kerjakan per alur utuh: contract, domain, repository, service, router, layar, tes.
4. Tampilan mengikuti gambar di docs/screens. Angka dan nama di gambar hanya contoh, ambil semuanya dari database.
5. Perubahan tabel selalu lewat migrasi baru. Jangan mengubah migrasi lama.
6. Aturan uang, stok, voucher, dan status diuji dengan tes integrasi, termasuk saat dua permintaan datang bersamaan.
7. Tahap selesai bila pnpm run check, tes integrasi, dan tes alurnya lolos, dan kamu sudah membandingkan layar 390 x 844 dengan gambarnya.
8. Akhiri dengan laporan singkat: yang jadi, yang belum, dan yang perlu saya coba di HP atau printer. Jangan menyebut sesuatu sudah diuji bila belum.

Bila dokumen saling bertentangan, atau keputusan sulit dibatalkan, tanya saya. Untuk hal lain, pilih yang paling sederhana dan sebutkan pilihanmu.

Mulai dengan menjalankan pnpm run check dan tes integrasi, lalu ceritakan pemahamanmu dalam 10 baris. Jangan menulis kode dulu.
```

## Tahap 0: uji printer dan kamera

```text
Kerjakan tahap 0. Buat halaman /dev/devices yang hanya ada di mode pengembangan.
- Tombol "Cetak struk contoh" dan "Cetak label contoh" ke printer 58 mm lewat Web Serial. Susun perintahnya dengan @point-of-sale/receipt-printer-encoder, di folder src/printing.
- Pisahkan penyusun isi cetakan dari cara mengirimnya. Sediakan pengirim cadangan lewat RawBT.
- Tombol "Pindai label" yang membaca QR dari kamera dengan barcode-detector.
- Contoh cetakan: docs/screens/36-print-templates.png, lebar 32 karakter, nomor nota di tengah.
Web Serial dan kamera butuh HTTPS atau localhost, jadi jelaskan cara termudah mencobanya dari HP saya.
Selesai bila saya mengonfirmasi hasil cetak dan pindai di perangkat asli. Tunggu kabar saya sebelum tahap berikutnya.
```

## Tahap 1: akun dan keamanan

```text
Kerjakan tahap 1: layar 1, 2, 3, dan 33 di docs/screens.
- Pasang Google Authenticator saat pertama masuk, dengan QR, tombol buka aplikasi, dan 10 kode cadangan yang tampil sekali saja. Kode cadangan disimpan sebagai hash dan hanya bisa dipakai sekali.
- Pemilik membuat akun, mengubah peran, menonaktifkan akun, dan mengatur ulang kata sandi serta verifikasi 2 langkah. Semua sesi akun itu langsung berakhir.
- Kata sandi sementara wajib diganti saat pertama masuk. Tabel belum punya kolomnya, jadi tambahkan lewat migrasi.
- Perintah terminal untuk membuat akun Pemilik pertama.
- Perubahan akun tercatat di activity_logs.
- Navigasi bawah: Pesanan, Ringkasan (Pemilik saja), Pengaturan.
Uji: akun yang belum memasang verifikasi tidak bisa membuka layar toko, dan kasir ditolak server saat memanggil prosedur milik Pemilik.
```

## Tahap 2: nota baru

```text
Kerjakan tahap 2: layar 6 sampai 11, dan cetakan 36.
- Cari atau tambah pelanggan. Nomor HP disamakan bentuknya sebelum disimpan.
- Data toko dan daftar layanan awal dimasukkan lewat skrip, karena layar pengaturannya baru dibuat di tahap 6.
- Layanan kiloan dan satuan dalam satu nota. Berat satu angka di belakang koma.
- Tanggal siap mengikuti layanan terlama dan bisa diganti.
- Bayar lunas, DP, atau nanti, dengan tunai, QRIS, atau transfer. Untuk tunai, hitung kembalian.
- Simpan sesuai "Alur menyimpan nota" di docs/architecture.md: satu transaksi, nomor dari daily_order_counters, harga dari database.
- Nota yang sedang diisi tetap ada saat halaman dimuat ulang.
- Cetak struk dan label, lalu buka WhatsApp dengan teks terisi. Gagal mencetak tidak membatalkan nota.
Uji: 40 nota bersamaan mendapat nomor berbeda, kiriman ganda menghasilkan satu nota, dan 3,2 kg cuci setrika + 2 kemeja + 1 bed cover = Rp75.600.
```

## Tahap 3: proses, pindai, dan serah terima

```text
Kerjakan tahap 3: layar 4, 5, 12, 13, 14, dan 15.
- Sempurnakan papan pesanan: pencarian nomor atau nama, saringan status, yang terlambat di atas.
- Ubah beberapa pesanan sekaligus. Yang gagal disebutkan satu per satu, yang lain tetap tersimpan.
- Tahan dan lepas pesanan dengan alasan. Pemilik bisa membatalkan nota dengan alasan.
- Pindai label membuka pesanan dan langsung menawarkan status berikutnya. Nomor nota selalu bisa diketik.
- Tandai siap dengan rak, lalu buka pesan WhatsApp siap.
- Serah terima menagih sisa dan menandai selesai dalam satu transaksi. Pembayaran melebihi sisa ditolak.
Uji: dua orang mengubah pesanan yang sama, dan pelunasan yang ditekan dua kali.
```

## Tahap 4: halaman lacak

```text
Kerjakan tahap 4: layar 17 dan 18, tanpa bagian promo.
- Status, linimasa empat tahap, rincian nota, sisa tagihan, dan tombol Chat laundry.
- Dirender di server. Panda mengikuti tahap pesanan, berkasnya di public/mascot.
- Kode salah atau nota batal menampilkan halaman "tidak ditemukan" yang ramah, tanpa membocorkan apa pun.
- Batasi permintaan berlebihan dari satu alamat.
- Pratinjau tautan di WhatsApp tidak memuat data pesanan.
```

## Tahap 5: diskon, paket, dan feedback

```text
Kerjakan tahap 5: layar 16, 19, 20, 21, 22, 25, 30, 31, dan 35, serta bagian promo di layar 17 dan 18.
- Diskon persen atau rupiah dengan syarat dan masa berlaku. Satu nota satu diskon.
- Paket kiloan prabayar: dijual lewat nota, kilonya dipotong saat mencuci, sisanya terlihat di nota dan halaman lacak pemiliknya.
- Halaman lacak menampilkan diskon berjalan dan paket dengan show_on_tracking aktif. Tambahkan pilihan yang sama di formulir diskon.
- Setelah serah terima, buka pesan selesai di WhatsApp dengan tautan feedback.
- Feedback satu kali per nota. Voucher dibuat dalam transaksi yang sama, untuk bintang berapa pun.
- Setelah feedback terkirim, tampilkan diskon, lalu ajakan ulasan Google Maps untuk semua pelanggan. Cerita mereka tersalin saat tombolnya ditekan. Ulasan Google tidak pernah menjadi syarat diskon.
- Bintang 1 dan 2 ditandai untuk dihubungi.
Uji: satu voucher dipakai 12 kasir bersamaan hanya berhasil sekali, voucher kedaluwarsa ditolak, dan paket tidak bisa minus.
```

## Tahap 6: pemilik

```text
Kerjakan tahap 6: layar 23, 24, 26, 27, 28, 29, 32, dan 34.
- Ringkasan: uang masuk per cara bayar, nota baru, piutang, dan yang perlu ditangani.
- Pilih tanggal: hari ini, 7 hari, bulan ini, bulan lalu, atau bebas. Batas hari mengikuti zona waktu toko.
- Laporan: uang masuk, pengeluaran, selisih, per minggu, per layanan, per jenis. Unduh Excel dengan write-excel-file.
- Pengeluaran dan stok. Membeli bahan mencatat pengeluaran dan menambah stok dalam satu transaksi. Beri peringatan saat stok di bawah batas.
- Layanan dan harga. Perubahan harga tidak mengubah nota lama.
- Pengaturan toko dan teks WhatsApp.
- Grafik batang memakai SVG sederhana, dengan angka yang sama dalam teks.
Uji: angka laporan sama dengan jumlah pembayaran dan pengeluaran, termasuk transaksi tengah malam dan pembayaran yang dibatalkan.
```

## Tahap 7: PWA dan rilis

```text
Kerjakan tahap 7.
- PWA bisa dipasang di Android. Ikon sudah ada di folder public.
- Service worker kecil: simpan berkas aplikasi dan halaman "Koneksi terputus" saja. Jangan menyimpan jawaban API atau halaman berisi data pelanggan. Membuat nota tanpa internet adalah Rilis 2.
- Saat versi baru tersedia, tampilkan ajakan memuat ulang. Jangan memuat ulang di tengah pengisian nota.
- Dockerfile standalone, Docker Compose dengan Caddy dan PostgreSQL. Port database tidak dibuka ke internet.
- Cadangan pg_dump tiap malam ke penyimpanan luar, disimpan 30 hari, beserta skrip dan panduan memulihkannya.
- Header keamanan termasuk Content Security Policy, pemeriksaan kesehatan, dan log tanpa data pribadi.
- Periksa kontras, ukuran sentuh, pembaca layar, dan kecepatan di jaringan 4G lambat.
- Tulis panduan satu halaman untuk kasir dan satu untuk Pemilik.
Akhiri dengan daftar uji di toko: jalankan berdampingan dengan nota kertas sampai angka tutup hari cocok.
```

## Kalau hasilnya melenceng

```text
Bandingkan pekerjaanmu dengan CLAUDE.md, docs/features.md, dan gambar layar tahap ini. Buat daftar perbedaannya, dari yang paling merugikan toko. Perbaiki semuanya, jalankan seluruh tes, lalu tunjukkan hasilnya.
```

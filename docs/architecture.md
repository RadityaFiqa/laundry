# Arsitektur sistem POS laundry

27 Des 2026 · @Raditya

Satu aplikasi Next.js dan satu database PostgreSQL melayani banyak laundry beserta cabangnya. Kasir, pemilik, dan halaman lacak pelanggan berjalan dari kode yang sama, tanpa layanan tambahan seperti Redis, antrean, atau API terpisah.

## Gambaran sistem

Modul aturan bisnis menjadi satu-satunya jalan ke database, sehingga layar toko dan halaman lacak selalu memakai perhitungan yang sama.

*Diagram: Semua layar dilayani satu aplikasi dan satu database (komponen sistem)*

Printer 58 mm · struk dan label\
HP Android di toko · kasir, petugas, pemilik\
HP pelanggan · browser, tanpa login\
Bluetooth\
WhatsApp\
HTTPS, wajib login\
HTTPS, kode acak\
Aplikasi Next.js · Layar toko · pesanan, ringkasan, pengaturan · Halaman lacak · status, promo, feedback · Modul aturan bisnis · pesanan, pembayaran, pelanggan, promo, feedback, stok, pengeluaran, laporan\
PostgreSQL · semua data dan sesi login

- **Cetak terjadi di HP.** Server menyiapkan isi struk, lalu HP mengirimnya ke printer lewat Bluetooth.
- **WhatsApp dibuka dari HP kasir.** Aplikasi hanya menyiapkan tautan `wa.me` dengan teks yang sudah terisi.

## Pilihan teknologi

Pakai versi stabil dari setiap paket, dan hanya tambahkan pustaka yang menggantikan pekerjaan nyata.

| Kebutuhan | Pilihan | Alasan |
| --- | --- | --- |
| Kerangka aplikasi | [Next.js 16](https://nextjs.org/support-policy) (16.5.3), React 19.3, TypeScript | Versi yang sedang didukung penuh; layar dan server dalam satu proyek |
| API | [tRPC](https://trpc.io/) 11.37.2 | Tipe data server langsung terbaca di layar, tanpa menulis ulang |
| Data di layar | TanStack React Query 5.108 | Cache, muat ulang berkala, dan pembatalan bila server menolak |
| Database | PostgreSQL 16 atau lebih baru | Transaksi dan batasan data menjaga uang dan nomor nota tetap benar |
| Akses database | [Drizzle ORM](https://www.npmjs.com/package/drizzle-orm) 0.45.4 | Dekat dengan SQL; versi 1.0 masih kandidat rilis, jadi belum dipakai |
| Validasi input | Zod 4 | Satu aturan dipakai di formulir dan di server |
| Tampilan | Tailwind CSS 4 dengan token Sistem desain POS laundry, ikon Lucide | Warna, ukuran, dan aturan tulisannya sudah ada |
| Rentang tanggal | react-day-picker 10, date-fns 4 | Kalender yang bisa dipakai pembaca layar, dengan zona waktu toko |
| Login | @node-rs/argon2, otpauth | Kata sandi Argon2id dan kode Google Authenticator |
| Pindai dan QR | barcode-detector 3, qrcode | Membaca QR di Chrome yang belum mendukungnya sendiri |
| Cetak | @point-of-sale/receipt-printer-encoder 4 | Menyusun perintah ESC/POS untuk kertas 58 mm |
| Excel | write-excel-file 4 | Masih dirawat; rilis terakhir exceljs Oktober 2023 |
| Pemasangan di HP | PWA: ikon di layar utama, terbuka satu layar penuh | Tidak perlu Play Store |
| Uji dan kerapian | Vitest, Playwright, Biome | Hitungan uang dan alur kasir paling mahal bila salah |

Pustaka state global, GraphQL, dan WebSocket tidak diperlukan. Papan pesanan dimuat ulang oleh React Query tiap 20 detik dan saat aplikasi dibuka kembali.

## Banyak laundry dan cabang

Semua laundry berbagi satu database, dan setiap baris data dimiliki satu cabang atau satu laundry.

| Tingkat | Tabel | Yang dimiliki |
| --- | --- | --- |
| Laundry | `businesses` | Karyawan, cabang, daftar layanan |
| Cabang | `shops` | Harga, pelanggan, pesanan, paket, promo, stok, pengeluaran |
| Penempatan | `employee_shops` | Kasir dan Petugas di cabang mana; Pemilik tidak perlu baris di sini |

Tiga lapis pengaman mencegah data tertukar:

1. **Tipe data.** Service yang menyentuh data cabang meminta `ShopActor`, yang hanya bisa didapat dari `enterShop`. Lupa memeriksa cabang membuat kode gagal dikompilasi.
2. **Kunci asing gabungan.** Pesanan menunjuk pelanggan lewat `(shop_id, customer_id)`. Database menolak pesanan yang memakai pelanggan cabang lain, walau kodenya keliru.
3. **Tes.** Dua laundry contoh saling mencoba membuka data. Tes lain gagal bila ada tabel baru tanpa pemilik.

- **Cabang ada di alamat halaman**, misalnya `/s/k3f9q2/orders`, dan di setiap panggilan API. Data dua cabang tidak bercampur di cache HP.
- **Cabang milik laundry lain dijawab “tidak ditemukan”**, sama seperti cabang yang tidak ada.
- **Harga disimpan di `shop_services`.** Cabang baru menyalin harga cabang pertama, lalu bisa berbeda.
- **Nomor nota dihitung per cabang.** Dua cabang bisa sama-sama punya nota 2712-018, dan label dibedakan oleh ID di kode QR.
- **Laundry bisa dinonaktifkan** lewat `suspended_at`. Semua sesinya langsung berhenti, datanya tetap ada.

Jam buka disimpan di `shop_opening_hours`, satu baris per hari buka; hari tanpa baris berarti tutup. Fungsi `promiseReady` menghitung tanggal siap dari jam ini, dan hasilnya disimpan di pesanan sehingga perubahan jam tidak menggeser nota lama.

## Struktur kode

Aplikasi ini adalah monolith bermodul: satu proyek dan satu database, tetapi kode server dibagi per bidang usaha dengan batas yang diuji otomatis.

```
src/
  app/                 halaman dan alamat saja, tanpa aturan bisnis
    (shop)/            layar yang wajib login
      s/[shop]/        semua layar satu cabang
      shops/  dashboard/   pilih cabang, ringkasan semua cabang
    login/  register/  join/  forgot-password/  set-password/
    t/[code]/          halaman lacak, promo, feedback
    api/trpc/[trpc]/   satu pintu masuk API
  features/            layar per fitur: komponen dan mutasi React Query
    orders/  auth/  payments/  reports/  ...
  modules/             aturan bisnis di server
    orders/
      contract.ts      bentuk data (Zod), dipakai server dan layar
      domain.ts        aturan murni, tanpa database
      repository.ts    satu-satunya yang menyentuh tabel
      service.ts       hak akses, transaksi, urutan kerja
      index.ts         pintu publik modul
    identity/  payments/  customers/  catalog/  promotions/  packages/
    feedback/  reminders/  supplies/  expenses/  reports/  shops/
  server/              database, sesi, tRPC (init, root, routers)
  printing/            penyusun struk dan label, koneksi printer
  shared/              tombol, format rupiah, klien tRPC
```

- **Arah ketergantungan satu jalur:** `app` ke `features`, lalu lewat tRPC ke `modules`. `modules` tidak mengenal Next.js, React, atau tRPC.
- **Layar hanya boleh mengambil `contract.ts`** dari sebuah modul, sehingga kode server tidak pernah ikut terkirim ke HP.
- **Modul memakai modul lain lewat `index.ts`**, tidak langsung ke tabel atau berkas dalamnya.
- **Pelanggaran menggagalkan tes.** Aturan ini diperiksa di `tests/architecture.test.ts`.

## Aliran data

Semua layar toko membaca dan menulis lewat tRPC dan React Query. Halaman pelanggan dirender di server saja, supaya ringan di HP mana pun.

1. Halaman memeriksa sesi, lalu memuat data awal langsung dari router tRPC. Selama menunggu, `loading.tsx` tampil begitu tautan ditekan.
2. React Query melanjutkan data itu di HP dan memuat ulang berkala.
3. Saat kasir mengubah status, kartu berpindah seketika. Bila server menolak, kartu kembali dan alasannya tampil.
4. Setiap perubahan mengirim status yang dilihat kasir. Bila orang lain sudah mengubahnya, server menolak dan data terbaru dimuat.
5. Penulisan tidak diulang otomatis. ID nota dan pembayaran dibuat di HP, sehingga menekan dua kali tidak menggandakan data.

Perubahan data memakai tRPC, bukan Server Action. ID Server Action [bisa berubah setiap build](https://nextjs.org/docs/messages/failed-to-find-server-action), padahal aplikasi di HP kasir bisa terbuka seharian saat versi baru dipasang. Nama prosedur tRPC tetap sama.

## Berpindah layar

- **Tiap folder yang berisi beberapa layar punya `loading.tsx`.** Batas memuat hanya bereaksi pada segmen tepat di bawahnya, jadi satu berkas di atas tidak cukup.
- **Menu bawah dimuat penuh lebih dulu** (`prefetch` di `bottom-nav.tsx`), paling lama 5 menit. React Query memperbarui datanya saat layar dibuka. Layar yang ditulis server, yaitu Pengaturan, memakai `RefreshOnOpen`.
- **Layout cabang memeriksa cabang sebelum layar memuat dikirim**, supaya cabang yang tidak terjangkau tetap dijawab 404. Layar yang tidak boleh dibuka suatu peran menampilkan "Halaman tidak ditemukan", tetapi statusnya 200 karena jawaban sudah mulai dikirim. Isinya tidak ikut terkirim.
- **Tombol kembali HP menuju Pesanan, lalu keluar.** Riwayat berisi Pesanan dan paling banyak satu layar di atasnya. Layar toko memakai `Link` dari `shared/ui/link` dan `useGo`, bukan `next/link` dan `router.push`.
- **Keluar akun memuat ulang halaman**, supaya layar yang tersimpan tidak terlihat orang berikutnya.

## Penamaan

Semua nama di kode memakai bahasa Inggris, dan semua teks yang dibaca orang di toko memakai bahasa Indonesia.

| Bagian | Bentuk | Contoh |
| --- | --- | --- |
| Tabel dan kolom | `snake_case`, tabel jamak | `order_items`, `due_at` |
| Variabel dan fungsi | `camelCase` | `createOrder`, `balanceDue` |
| Komponen dan tipe | `PascalCase` | `OrderCard`, `PaymentMethod` |
| Berkas, folder, alamat halaman | `kebab-case` | `status-chip.tsx`, `/orders/new` |
| Log, komentar kode, pesan commit | Bahasa Inggris | `Payment exceeds balance` |
| Tombol, judul, pesan kesalahan, struk | Bahasa Indonesia | Simpan nota |

Terjemahan status dan peran dikumpulkan di `labels.ts` pada tiap fitur, sehingga layar tidak pernah menampilkan nilai mentah dari database.

| Di layar | Di kode |
| --- | --- |
| Nota, pesanan | `order` |
| Diterima | `received` |
| Dicuci, Dikeringkan, Disetrika, Dikemas | `washing`, `drying`, `ironing`, `packing` |
| Siap, Selesai | `ready`, `completed` |
| Ditahan | `hold_reason` terisi |
| Pelanggan, layanan, karyawan | `customer`, `service`, `employee` |
| Pemilik, Kasir, Petugas | `owner`, `cashier`, `operator` |
| Tunai, QRIS, Transfer | `cash`, `qris`, `transfer` |
| Sisa tagihan | `balance_due` |
| Rak, kantong | `shelf`, `bag` |
| Feedback, promo feedback | `feedback, voucher` |
| Diskon, paket prabayar | `promotion, package` |
| Kuota paket, pengingat | `package_usage, customer_reminder` |
| Laundry, cabang | `business, shop` |
| Pengeluaran, stok bahan | `expense, supply` |

## Database

Skema lengkapnya ada di folder `drizzle/`: 28 tabel dan empat tampilan, yaitu `order_balances`, `supply_levels`, `customer_package_balances`, dan `customer_activity`. Setiap perubahan ditulis sebagai migrasi baru.

*Diagram: Pesanan menjadi pusat, dan uang serta status dicatat sebagai daftar (tabel utama dan hubungannya)*

Panah menunjuk ke tabel yang bisa punya banyak baris; semua tabel di sini membawa pemiliknya\
customers · name, whatsapp · notes, accepts\_reminders\
orders · order\_date + daily\_number · tracking\_code (unique) · status, due\_at, shelf · hold\_reason, cancel\_reason\
payments · amount, method, paid\_at · received\_by\
order\_status\_events · status, occurred\_at · changed\_by\
shop\_services · service\_id, price · turnaround\_days, is\_active\
order\_items · item\_name, unit\_price · quantity, subtotal\
employees · email, role, password\_hash · totp\_secret\_encrypted\
Pemilik data: businesses, shops, shop\_opening\_hours, employee\_shops, services\
Pendukung: sessions, password\_resets, recovery\_codes, daily\_order\_counters, feedback,\
vouchers, promotions, packages, customer\_packages, package\_usages, customer\_reminders,\
expenses, supplies, supply\_movements, activity\_logs, change\_logs

1. **Uang disimpan sebagai bilangan bulat rupiah.** Tidak ada desimal, jadi tidak ada selisih pembulatan.
2. **Berat memakai `numeric(6,1)`.** 3,2 kg x Rp8.000 selalu menghasilkan Rp25.600.
3. **Sisa tagihan tidak disimpan.** Tampilan `order_balances` menghitungnya dari `order_items` dikurangi diskon, kilo yang dibayar dengan paket, dan pembayaran yang tidak dibatalkan.
4. **Harga dan nama layanan disalin ke `order_items`.** Nota lama tidak berubah saat harga naik.
5. **Nomor nota diambil dari `daily_order_counters`.** Baris itu terkunci selama transaksi, sehingga dua kasir tidak mungkin mendapat nomor yang sama.
6. **Semua tabel punya `created_at` dan `updated_at`.** Pemicu database mengisi `updated_at`, jadi tidak bisa terlupa.
7. **Setiap tambah, ubah, dan hapus tercatat di `change_logs`**, lengkap dengan pelakunya, isi sebelum, dan isi sesudah. Kata sandi, kode, nama, nomor HP, dan catatan disamarkan. Tabel baru perlu dipasangi pemicu `set_updated_at` dan `log_change` di migrasinya.
8. **Tanggal nota dihitung dalam zona waktu toko.** Bawaannya WIB (`Asia/Jakarta`); tiap cabang bisa memakai zona lain.

Skema ini sudah dijalankan di PostgreSQL 16. Nota contoh menghasilkan total Rp75.600 dan sisa Rp35.600 meskipun harga dinaikkan sesudahnya, dan 40 permintaan nomor yang datang bersamaan menghasilkan 40 nomor berbeda.

Tabel promo, paket, dan stok juga sudah diuji. Dari 12 kasir yang memakai satu voucher bersamaan, tepat satu yang berhasil. Paket 20 kilo yang dipakai 3,5 kilo menyisakan 16,5 kilo.

## Alur menyimpan nota

Semua langkah di server berjalan dalam satu transaksi: nota tersimpan lengkap, atau tidak sama sekali.

1. HP membuat ID unik untuk nota dan pembayaran saat kasir membuka layar nota baru.
2. Kasir menekan **Terima DP**. Prosedur tRPC memeriksa sesi dan memvalidasi isi nota.
3. Server mencari ID nota itu. Bila sudah ada, server mengembalikan nota yang tersimpan dan berhenti.
4. Server membaca harga dari database, bukan dari HP, lalu mengambil nomor nota berikutnya.
5. Server menyimpan pesanan, baris pesanan, pembayaran, dan status Diterima.
6. HP menampilkan nomor nota serta tombol cetak dan kirim WhatsApp.

Langkah 3 mencegah nota ganda saat kasir menekan dua kali atau sinyal putus di tengah jalan. ID dari HP juga menyiapkan mode offline di Rilis 2.

Pembayaran sisa mengikuti pola yang sama. Server mengunci baris pesanan, menghitung sisa, dan menolak jumlah yang melebihinya.

## Cetak ke printer 58 mm

Cetak langsung dari Chrome adalah jalur utama, dan aplikasi RawBT menjadi cadangan. Bagian ini paling berisiko, jadi uji di printer Anda sebelum membuat layar lain.

| Jenis printer | Cara dari HP Android | Catatan |
| --- | --- | --- |
| Bluetooth Classic (SPP) | Web Serial | Didukung [Chrome Android sejak versi 138](https://developer.chrome.com/release-notes/138); printer dipasangkan dulu di pengaturan Bluetooth HP |
| Bluetooth Low Energy | Web Bluetooth | Alamat layanan Bluetooth tiap merek bisa berbeda |
| Keduanya, bila cara di atas gagal | [RawBT](https://sourceforge.net/app/rawbt-print-service/android/) | Aplikasi tambahan di HP kasir yang bisa dipanggil dari situs web |

- **Satu penyusun struk, tiga jalur kirim.** Folder `printing/` mengubah nota menjadi perintah ESC/POS. Cara mengirimnya bisa ditukar tanpa mengubah isi struk.
- **Koneksi dibuka tiap kali mencetak.** Menurut [tim Chromium](https://groups.google.com/a/chromium.org/g/blink-dev/c/BqUGCcurReE), kabar tersambung atau terputus belum sepenuhnya didukung di Android.
- **Gagal cetak tidak membatalkan nota.** Nota sudah tersimpan, dan kasir bisa menekan **Cetak ulang**.
- **Buka lewat Chrome.** Web Serial tidak tersedia di browser bawaan aplikasi lain, misalnya saat tautan dibuka di dalam aplikasi chat.

## Pindai label

Kode QR di label kantong berisi ID pesanan dan nomor kantong, bukan tautan lacak pelanggan.

- **Chrome di Android bisa membaca QR langsung dari kamera** lewat [Barcode Detection API](https://developer.chrome.com/docs/capabilities/shape-detection). Google Play Services harus ada di HP. Bila tidak tersedia, aplikasi memuat pustaka pembaca QR.
- **Hak tetap diperiksa di server.** Orang yang memindai label tanpa login hanya melihat kode, bukan data pesanan.
- **Nomor nota selalu bisa diketik**, untuk label yang luntur atau sobek.
- **Uji label di cucian nyata.** Kertas termal bisa pudar bila kena panas dan lembap.

## Feedback, promo, dan ulasan Google

Diskon diberikan untuk feedback di web, berapa pun bintangnya. Ajakan ulasan Google Maps tampil sesudahnya, untuk semua pelanggan dan tanpa imbalan.

1. Kasir menyerahkan cucian, lalu mengirim pesan selesai lewat WhatsApp dengan tautan feedback.
2. Pelanggan mengirim feedback di `/t/[code]/feedback`. Server menyimpan feedback dan voucher dalam satu transaksi, satu kali per nota. Voucher hanya diberikan sekali per nomor pelanggan, dijaga oleh kunci unik `vouchers_feedback_once_key`.
3. Halaman berikutnya menampilkan diskon, lalu tombol ke halaman ulasan toko di Google Maps.
4. Saat pelanggan mencuci lagi, kasir memilih namanya dan voucher muncul sendiri. Baris voucher dikunci supaya hanya terpakai sekali.

> ⚠️ Jangan memberi diskon untuk ulasan Google. [Kebijakan Google](https://support.google.com/contributionpolicy/answer/7400114) melarang imbalan untuk ulasan, dan juga melarang hanya mengajak pelanggan yang puas.

Halaman lacak menampilkan diskon yang sedang berjalan dan paket yang dijual, selama kolom `show_on_tracking` aktif. Halaman itu tidak pernah menampilkan voucher atau sisa paket orang lain.

## Paket prabayar di nota

Pemotongan kuota terjadi di transaksi yang sama dengan penyimpanan nota, sehingga kilo dan tagihan tidak pernah berbeda.

1. Server mengunci paket milik pelanggan di `customer_packages`, diurutkan dari yang lebih dulu berakhir. Dua kasir tidak bisa memakai kilo yang sama.
2. Server menghitung sisa dari `customer_package_balances`, lalu membagi berat ke paket lewat `coverWithPackages` di `modules/packages/domain.ts`.
3. Setiap paket yang terpakai menjadi satu baris `package_usages` berisi kilo dan rupiah yang ditanggung.
4. Kekurangannya tetap menjadi tagihan. Bila pelanggan membeli paket baru di nota itu, paketnya dibuat dulu lalu ikut dihitung.
5. HP mengirim sisa kuota yang dilihat kasir. Bila berbeda dengan server, nota ditolak dan angka terbaru tampil.

Sisa kuota tidak disimpan sebagai angka. Tampilan menghitungnya dari paket dikurangi pemakaian, tanpa menghitung nota yang dibatalkan.

## Pelanggan dan pengingat

Daftar pelanggan yang lama tidak mencuci dihitung saat dibuka dari `customer_activity`, jadi tidak perlu tugas terjadwal.

- **Masuk daftar bila** nota terakhir lebih lama dari `inactive_after_days`, tidak ada cucian atau paket yang masih berjalan, `accepts_reminders` aktif, dan belum diingatkan dalam `reminder_cooldown_days`.
- **Pengingat dicatat saat WhatsApp dibuka.** Satu transaksi menyimpan `customer_reminders` dan voucher. ID dibuat di HP, sehingga menekan dua kali tidak membuat dua voucher.
- **Server memeriksa ulang jarak pengingat** sambil mengunci baris pelanggan, supaya dua kasir tidak mengingatkan orang yang sama. Batas 20 sehari dijaga dengan satu kunci per cabang.
- **Hasil bulan ini** mencari pengingat terakhir sebelum tiap nota, paling lama 30 hari, jadi satu nota hanya dihitung untuk satu pengingat.
- **Satu voucher punya satu asal**, yaitu feedback atau pengingat.
- **Menghapus data pelanggan** mengosongkan nama, nomor, dan catatan, lalu mengisi `anonymized_at`. Nota tetap ada untuk laporan.

Pengingat dikirim satu per satu oleh kasir, paling banyak 20 sehari. [WhatsApp melarang pesan massal](https://faq.whatsapp.com/361005896189245/) dan bisa memblokir nomor yang sering dilaporkan penerimanya.

## Stok dan pengeluaran

Membeli bahan cukup dicatat sekali: satu transaksi menyimpan pengeluaran di `expenses` dan menambah stok di `supply_movements`.

- **Jumlah stok tidak disimpan sebagai angka tetap.** Tampilan `supply_levels` menjumlahkan riwayat masuk, keluar, dan koreksi hitung.
- **Laporan memakai tanggal uang bergerak.** Uang masuk dihitung dari `payments`, dan pengeluaran dari `expenses`. Selisihnya bukan laba akuntansi, karena stok yang belum terpakai ikut terhitung sebagai pengeluaran.
- **Paket prabayar dihitung sebagai uang masuk saat dijual**, bukan saat kilonya dipakai.

## Login dan keamanan

Setiap orang masuk dengan email dan kata sandi. Verifikasi 2 langkah dengan Google Authenticator opsional, dan disarankan untuk Pemilik.

1. **Laundry baru mendaftar sendiri.** Pemilik mengisi nama laundry, WhatsApp, email, dan kata sandi, lalu langsung bisa masuk. Email hanya berisi ucapan selamat. Kepemilikan alamat email karena itu tidak diperiksa; pemilik alamat yang didaftarkan orang lain bisa mengambil alih akunnya lewat Lupa kata sandi. Cabang pertama memakai nama laundry.
2. **Karyawan bergabung lewat tautan Pemilik.** Akunnya baru bisa dipakai setelah Pemilik memilih peran dan cabang.
3. **Lupa kata sandi.** Tautan dikirim lewat email, atau dibuatkan Pemilik. Tautan berlaku 30 menit, sekali pakai, dan paling banyak tiga email per jam. Setelah kata sandi diganti, semua sesi berakhir.
4. **Verifikasi 2 langkah.** Yang mengaktifkannya mendapat 10 kode cadangan. Reset kata sandi tidak mematikannya.
5. **Sesi berlaku 12 jam**, jadi cukup sekali masuk tiap hari kerja.

Halaman daftar dan lupa kata sandi selalu menjawab sama, terdaftar atau tidak. Rahasia di tautan ditaruh setelah tanda `#`, sehingga tidak tercatat di log server.

Isi email ada di `src/server/mail/templates` sebagai template Handlebars: satu berdesain dan satu teks biasa untuk tiap email. Gambar panda ikut dikirim di dalam email sebagai PNG, karena Gmail tidak menampilkan SVG.

| Hak | Pemilik | Kasir | Petugas |
| --- | --- | --- | --- |
| Mengubah status dan rak | Ya | Ya | Ya |
| Membuat nota, menerima bayar, serah terima | Ya | Ya | Tidak |
| Menjual paket, memakai diskon di nota | Ya | Ya | Tidak |
| Membuka semua cabang, menambah cabang, menyetujui karyawan | Ya | Tidak | Tidak |
| Melihat dan mengubah pelanggan, melihat kuota paket, mengirim pengingat | Ya | Ya | Tidak |
| Menghapus data pelanggan, mengatur pengingat, melihat hasilnya | Ya | Tidak | Tidak |
| Membatalkan nota atau pembayaran | Ya | Tidak | Tidak |
| Ringkasan, laporan, harga, diskon, paket, stok, pengeluaran, karyawan | Ya | Tidak | Tidak |

- **Hak diperiksa di setiap service.** Menyembunyikan tombol saja tidak cukup.
- **Kata sandi, token sesi, dan kode cadangan disimpan sebagai hash.** Kata sandi memakai Argon2id. Kunci Google Authenticator dienkripsi, dengan kunci enkripsi di luar database.
- **Halaman lacak memakai kode acak 22 karakter.** Halamannya tidak diindeks Google dan tidak memuat nama lengkap, nomor HP, atau alamat.
- **Next.js diperbarui rutin.** Rilis keamanan [Desember 2026](https://nextjs.org/blog/upcoming-nextjs-security-release-december-2026) saja menutup delapan celah berisiko tinggi.
- Percobaan masuk dibatasi. Akun terkunci 5 menit setelah lima kali salah, baik di kata sandi maupun di kode. Satu kode hanya bisa dipakai sekali.

- **Header keamanan.** Content Security Policy dengan nonce dipasang di `src/proxy.ts`. Berkas yang sama membatasi halaman lacak 60 permintaan per menit dari satu alamat.
- **Log tidak memuat isi data.** `src/server/log.ts` hanya mencatat tempat dan jenis kesalahan, karena pesan kesalahan database mengulang data yang dikirim.

## Aplikasi di layar utama

Service worker di `src/app/sw.js` hanya menyimpan berkas aplikasi dan satu halaman "Koneksi terputus", tidak pernah pesanan atau data pelanggan. Versi baru ditawarkan lewat tombol **Muat ulang**, dan tidak muncul saat kasir mengisi nota atau menerima bayar.

## Hosting dan cadangan

Mulai dengan satu VPS yang menjalankan tiga kontainer lewat Docker Compose: Caddy untuk HTTPS, aplikasi Next.js, dan PostgreSQL.

| Pilihan | Cocok bila | Yang perlu diperhatikan |
| --- | --- | --- |
| Satu VPS (saran) | Anda atau rekan bisa mengurus server Linux | Pembaruan dan cadangan menjadi tanggung jawab Anda |
| Vercel dan PostgreSQL terkelola | Tidak ada yang mengurus server | Paket Hobby Vercel [tidak untuk pemakaian komersial](https://www.dreamhost.com/guides/node-js/vercel-bill-as-you-grow/), jadi perlu paket berbayar |

- **Lokasi server di Jakarta atau Singapura**, supaya layar kasir cepat terbuka.
- **Aplikasi dibangun dengan `output: "standalone"`** agar [image Docker kecil](https://nextjs.org/docs/app/building-your-application/deploying). Port aplikasi dan database tidak dibuka ke internet.
- **Cadangan `pg_dump` tiap malam ke penyimpanan di luar server**, disimpan 30 hari. Cadangan yang satu server dengan database ikut hilang bila servernya rusak.
- **Cara memasang, mencadangkan, dan memulihkan** ada di `docs/panduan/pemasangan.md`.
- **Coba pulihkan cadangan sebulan sekali** ke database uji.
- **Migrasi database berjalan sebelum versi baru dinyalakan**, dan hanya menambah kolom atau tabel dulu.
- **Email.** Pendaftaran dan reset kata sandi membutuhkan layanan email (SMTP) dengan domain Anda sendiri. Tanpa itu, laundry baru tidak bisa mendaftar, dan kata sandi hanya bisa diganti lewat tautan dari Pemilik.
- **Pantau dua hal dari luar:** aplikasi masih menjawab, dan cadangan semalam berhasil.

## Urutan pengerjaan

Kerjakan yang paling tidak pasti lebih dulu, lalu satu alur utuh dari nota sampai serah terima.

1. **Uji cetak.** Satu halaman yang mencetak struk dan label QR ke printer Anda, lalu memindai label itu dari HP Anda.
2. **Fondasi.** Proyek Next.js, skema database, login email, pendaftaran, cabang, komponen dasar.
3. **Nota baru.** Pelanggan, layanan, bayar atau DP, cetak, kirim WhatsApp.
4. **Proses dan serah terima.** Papan pesanan, pindai label, ubah status, rak, pelunasan.
5. **Halaman lacak.**
6. **Diskon, paket, dan feedback.** Potongan di nota, paket prabayar, pesan selesai, voucher, promo di halaman lacak.
7. **Pemilik.** Ringkasan, laporan, pengeluaran, stok, harga, karyawan.
8. **Uji di toko.** Jalankan berdampingan dengan nota kertas sampai angka tutup hari selalu cocok.
9. **Fase 2: banyak cabang, pelanggan, paket, dan pengingat.** Keadaannya ada di `docs/progress-phase-2.md`.

## Kapan arsitektur ini perlu diubah

Satu aplikasi dan satu database tetap cukup sampai salah satu hal ini terjadi.

| Pemicu | Perubahan |
| --- | --- |
| WhatsApp dikirim otomatis | Tambah tabel antrean di PostgreSQL dan satu proses pengirim |
| Foto kondisi cucian | Tambah penyimpanan berkas; database hanya menyimpan alamatnya |
| Laundry yang bergabung makin banyak | Aktifkan Row-Level Security PostgreSQL sebagai lapis keempat, dan pindahkan database ke server sendiri |

Kamu melanjutkan LaundryKu, PWA kasir laundry dengan halaman lacak pelanggan. Fase 1 (nota, pembayaran, cetak, papan pesanan, serah terima, halaman lacak, feedback, diskon, laporan, pengeluaran, stok) dianggap sudah dibuat. Kerjakan seluruh fase 2 di bawah ini sampai selesai.

Fase 2 berisi:
A. Banyak laundry dan cabang
B. Pendaftaran, persetujuan karyawan, dan reset kata sandi
C. Verifikasi 2 langkah menjadi opsional
D. Jam buka per hari
E. Kelola pelanggan
F. Paket prabayar: penjualan, kuota, dan pemakaian saat membuat nota
G. Mengingatkan pelanggan yang lama tidak mencuci

# Data yang perlu saya isi

- Layanan email (SMTP): [SMTP], pengirim: [EMAIL PENGIRIM]
- Domain: [DOMAIN]
- Pengingat: lama tidak mencuci [60 hari], jarak antar pengingat [30 hari], diskon [Rp10.000], berlaku [30 hari]

Kurung siku yang belum saya ganti dipakai sebagai nilai awal yang bisa diubah di pengaturan. Untuk SMTP yang kosong, cetak email ke terminal selama pengembangan.

# Sebelum menulis kode

1. Baca CLAUDE.md, docs/features.md, docs/architecture.md, docs/design-system/README.md, dan docs/screens/README.md. Tiru pola di src/modules/orders, src/features/orders, dan src/server/trpc.
2. Periksa apa yang sudah ada untuk A sampai G. Kerangka terbaru sudah memuat sebagian besar A, B, dan D beserta tesnya. Jangan menulis ulang yang sudah memenuhi aturan di bawah, cukup lengkapi. Bila kode ini masih versi satu toko dan ada folder ../laundryku-starter, pakai folder itu sebagai contoh, lalu sesuaikan dengan kode di sini. Jangan menimpa berkas yang sudah saya ubah.
3. Jalankan npm run check dan tes integrasi, lalu catat hasil awalnya.
4. Buat docs/progress-phase-2.md berisi daftar bagian A sampai G dengan keadaannya: sudah ada, perlu dilengkapi, atau belum ada. Perbarui berkas ini setiap kali satu bagian selesai, supaya pekerjaan bisa dilanjutkan di percakapan baru.

# Cara kerja

- Kerjakan berurutan dari A sampai G tanpa menunggu saya di antaranya. Berhenti dan bertanya hanya bila keputusannya sulit dibatalkan, terutama yang bisa menghilangkan data.
- Kerjakan tiap bagian utuh: tabel dan migrasi, contract, domain, repository, service, router tRPC, layar, tes. Lanjut ke bagian berikutnya setelah tes bagian itu lolos.
- Kerjakan di branch git baru dan simpan satu commit per bagian. Jangan push.
- Nama tabel, kolom, berkas, dan kode memakai bahasa Inggris. Semua yang dibaca kasir dan pelanggan memakai bahasa Indonesia.
- Tampilan mengikuti docs/screens. Angka dan nama di gambar hanya contoh. Setiap layar punya keadaan memuat, kosong, gagal, dan koneksi putus.
- Uang adalah bilangan bulat rupiah dan dihitung server. Setiap service memeriksa hak akses.
- Perubahan tabel lewat migrasi baru. Jangan mengubah migrasi lama.

# A. Banyak laundry dan cabang (layar 34, 59, 60, 62, 63)

- businesses adalah laundry, shops adalah cabangnya. Satu aplikasi dipakai banyak laundry, dan masing-masing bisa punya beberapa cabang.
- Milik laundry: karyawan dan daftar layanan. Milik cabang: harga dan lama pengerjaan (shop_services), jam buka, pelanggan, pesanan, pembayaran, paket, promo, voucher, stok, dan pengeluaran.
- Alamat layar cabang: /s/[shop]/..., dengan kode cabang acak yang pendek. Prosedur data cabang memakai shopProcedure, dan servicenya menerima ShopActor dari enterShop.
- Setiap tabel milik cabang punya shop_id dan kunci asing gabungan (shop_id, id), sehingga database menolak data yang tercampur antar cabang.
- Cabang milik laundry lain dijawab "tidak ditemukan", bukan "tidak boleh".
- Pemilik membuka semua cabang. Kasir dan Petugas hanya cabang yang ditugaskan di employee_shops. Yang punya satu cabang langsung masuk ke cabang itu.
- Cabang baru menyalin layanan dan harga dari cabang pertama. Setelah itu harganya bisa berbeda, tanpa mengubah nota lama.
- Nomor nota dihitung per cabang. Nomor pelanggan yang sama boleh terdaftar di dua cabang sebagai dua pelanggan.
- Pemilik bisa mengubah nama, alamat, WhatsApp, dan zona waktu cabang, serta melihat ringkasan semua cabang: uang masuk, jumlah nota, dan yang perlu ditangani.
- Nama cabang tampil di atas layar dan membuka pilihan cabang.

Bila database masih versi satu toko dan sudah berisi data:

- Tulis migrasi baru yang memindahkannya: toko lama menjadi satu laundry dengan satu cabang, semua data lama menjadi milik cabang itu, dan semua karyawan lama ditugaskan ke sana. Isi dulu kolom barunya, baru jadikan wajib.
- Nomor nota, tautan lacak, label QR, dan voucher lama harus tetap berlaku.
- Coba migrasinya pada salinan database. Bandingkan jumlah nota, total pembayaran, piutang, sisa stok, dan sisa kuota sebelum dan sesudahnya. Semuanya harus sama.
- Jangan menjalankannya pada database yang sedang dipakai toko. Berikan langkah pencadangan dan penerapannya kepada saya.

# B. Pendaftaran dan akun (layar 1, 33, 50 sampai 58)

Daftarkan laundry (/register)

- Isian: nama laundry, nama dan nomor WhatsApp cabang pertama, nama Pemilik, dan email.
- Kata sandi dibuat dari tautan yang dikirim ke email itu. Laundry, cabang, dan akun Pemilik dibuat dalam satu transaksi.
- Satu email hanya untuk satu laundry. Jawaban halaman selalu sama, terdaftar atau tidak.

Karyawan bergabung (/join/[code])

- Karyawan membuka tautan dari Pemilik, lalu mengisi nama, email, dan kata sandi. Akunnya belum bisa dipakai sebelum disetujui.
- Pemilik memilih peran dan cabang, atau menolak. Pemilik bisa menutup pendaftaran dan mengganti tautannya.

Reset kata sandi (/forgot-password dan /set-password)

- Tautan dikirim lewat email, atau dibuatkan Pemilik untuk karyawannya.
- Berlaku 30 menit dan sekali pakai. Lewat email paling banyak 3 per jam untuk satu akun. Simpan hanya hash-nya, dan taruh rahasianya setelah tanda # di alamat.
- Setelah kata sandi diganti, semua sesi akun itu berakhir.

Kelola akun

- Setiap orang bisa mengganti kata sandi, melihat HP yang sedang masuk, dan mengeluarkan salah satunya.
- Pemilik bisa mengubah peran dan cabang karyawan atau menonaktifkannya. Sesi akun yang dinonaktifkan langsung berakhir. Pemilik terakhir tidak bisa dinonaktifkan atau diturunkan perannya.
- Batasi percobaan masuk, pendaftaran, dan reset per alamat IP. Hapus pendaftaran yang tidak diselesaikan setelah 7 hari.
- Perubahan akun dan cabang tercatat di activity_logs.

# C. Verifikasi 2 langkah opsional (layar 2, 3, 58)

- Tidak aktif sejak awal dan tidak pernah diwajibkan. Tampilkan saran mengaktifkannya hanya untuk Pemilik. Hapus aturan lama yang mewajibkannya. Akun yang sudah mengaktifkannya tetap aktif.
- Pasang Google Authenticator dengan QR, tombol buka aplikasi, dan satu kode untuk memastikan. Berikan 10 kode cadangan yang tampil sekali saja, disimpan sebagai hash, dan sekali pakai.
- Mematikannya meminta kata sandi dan kode. Pemilik bisa mematikannya untuk karyawan yang kehilangan HP.
- Reset kata sandi tidak mematikannya.

# D. Jam buka per hari (layar 18, 61)

- Tiap cabang mengatur jam buka dan tutup untuk Senin sampai Minggu, atau menandai hari tutup. Minimal satu hari buka, dan jam tutup harus setelah jam buka. Hanya Pemilik yang bisa mengubahnya.
- Tombol "Samakan semua" menyalin jam hari pertama yang buka.
- Tanggal siap di nota baru melompati hari tutup lewat promiseReady. Bila kasir memilih hari tutup, beri peringatan. Nota lama tidak berubah.
- Halaman lacak menampilkan jam buka hari ini, atau hari buka berikutnya bila sedang tutup.

# E. Kelola pelanggan (layar 37, 38, 39)

- Tab Pelanggan di menu bawah untuk Pemilik dan Kasir, tidak untuk Petugas.
- Daftar dengan pencarian nama dan nomor, dimuat bertahap, yang terakhir datang di atas. Sisa paket tampil di barisnya.
- Detail: jumlah nota, total belanja, terakhir datang, paket aktif, catatan, dan nota terakhir. Nota batal tidak dihitung sebagai kunjungan.
- Ubah nama, nomor, catatan, dan kesediaan menerima pengingat. Nomor yang sudah dipakai pelanggan lain di cabang itu ditolak dengan menyebut namanya.
- Hapus data pelanggan, khusus Pemilik, dengan konfirmasi: kosongkan nama, nomor, dan catatan, tetapi notanya tetap ada untuk laporan. Tolak bila masih ada cucian, tagihan, atau paket aktif.

# F. Paket prabayar (layar 40 sampai 46)

- Jual paket kiloan dari detail pelanggan atau saat membuat nota. Paket punya kuota kilo, harga, layanan yang berlaku, dan masa berlaku.
- Pemegang paket: tampilkan jumlah paket aktif, sisa kuota, dan tanggal berakhir. Tandai "Hampir habis" bila sisanya 10 persen atau kurang, dan "Berakhir n hari lagi" bila tinggal 7 hari. Keduanya di urutan atas.
- Pemakaian paket: pembelian dan setiap nota yang memakainya, serta tombol kirim sisa kuota lewat WhatsApp.
- Halaman lacak menampilkan sisa paket pelanggan itu.

Skema saat membuat nota:

1. Pelanggan yang punya paket langsung terlihat sisa kuotanya setelah dipilih.
2. Berat untuk layanan yang sesuai memotong kuota, dari paket yang paling dulu berakhir.
3. Kuota cukup: bagian itu tidak ditagih lagi.
4. Kuota kurang: kasir memilih harga biasa untuk kekurangannya, atau menjual paket baru di nota yang sama.
5. Layanan lain di nota tetap ditagih. Diskon hanya memotong bagian yang dibayar, dan satu nota memakai satu diskon.
6. Ringkasan menampilkan kilo terpakai, sisa kuota setelah nota, dan jumlah yang harus dibayar.
7. Saat disimpan, server mengunci paket dan menghitung ulang di transaksi yang sama dengan nota. Bila sisanya sudah berubah, tolak dan tampilkan angka terbaru.

- Hitungannya ada di src/modules/packages/domain.ts. Sisa kuota selalu dihitung, tidak disimpan. Nota yang dibatalkan mengembalikan kuotanya.
- Penjualan paket yang kilonya sudah dipakai tidak bisa dibatalkan.
- Ikuti contoh angka di docs/features.md.

# G. Ajak pelanggan kembali (layar 47, 48, 49)

- Daftar pelanggan yang tidak mencuci lebih dari 30, 60, atau 90 hari, yang paling banyak notanya di atas. Pelanggan dengan cucian atau paket berjalan dan yang menolak pengingat tidak ditampilkan. Yang baru diingatkan tampil tidak aktif dengan tanggal boleh diingatkan lagi.
- Pilih beberapa pelanggan, lalu buka WhatsApp satu per satu dengan pesan terisi. Kasir yang menekan kirim. Jangan mengirim otomatis dan jangan membuat pesan siaran.
- Pesan memuat nama, ajakan, diskon bila diaktifkan, dan cara berhenti menerima pengingat.
- Saat WhatsApp dibuka, simpan pengingat dan voucher dalam satu transaksi dengan ID dari HP. Server memeriksa ulang jarak pengingat dan batas 20 per hari untuk tiap cabang.
- Hasil bulan ini, khusus Pemilik: jumlah diingatkan, jumlah yang membuat nota dalam 30 hari sesudahnya, dan uang masuk dari nota itu. Satu nota hanya dihitung untuk satu pengingat.
- Pengaturan per cabang, khusus Pemilik: lama tidak mencuci, jarak pengingat, diskon, masa berlaku, dan teks pesan.

# Yang wajib diuji

- Pemilik dan karyawan laundry lain, serta kasir cabang lain, tidak bisa membaca atau mengubah data lewat prosedur mana pun.
- Pendaftaran laundry sampai masuk ke cabangnya, dan persetujuan karyawan sampai hanya melihat cabang yang dipilih.
- Tautan kata sandi dan kode cadangan ditolak saat dipakai kedua kali. Akun tanpa verifikasi 2 langkah tetap bisa bekerja penuh.
- Kasir yang dipindah cabang langsung kehilangan akses ke cabang lama.
- Nota di hari sebelum hari tutup mendapat tanggal siap di hari buka berikutnya.
- 40 nota bersamaan di satu cabang mendapat nomor berbeda, dan dua cabang punya urutan sendiri.
- Dua nota bersamaan tidak bisa memakai kilo yang sama, dan nota batal mengembalikan kuota.
- Dua kasir mengingatkan orang yang sama bersamaan hanya tercatat sekali, dan menekan dua kali membuat satu voucher.
- Bila ada migrasi dari satu toko: semua angka sebelum dan sesudahnya sama, dan tautan lacak lama tetap terbuka.

# Selesai bila

- npm run check, tes integrasi, tes alur di Chrome, dan npm run build lolos.
- Setiap layar 390 x 844 sudah dibandingkan dengan gambarnya.
- CLAUDE.md, README.md, dan docs/progress-phase-2.md sudah sesuai dengan kode.

Akhiri dengan laporan singkat: yang jadi, yang belum, langkah menerapkan migrasi, dan yang perlu saya coba sendiri di HP, printer, atau email. Jangan menyebut sesuatu sudah diuji bila belum.

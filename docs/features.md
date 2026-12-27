# Fitur aplikasi POS dan pelacakan laundry

27 Des 2026 · @Raditya

Rilis 1 menangani satu cucian dari nota sampai feedback pelanggan, sekaligus mencatat uang masuk, pengeluaran, dan stok bahan. Kasir membuat nota kurang dari satu menit, dan pelanggan melihat statusnya lewat tautan tanpa memasang aplikasi.

## Pengguna

Empat peran memakai satu data pesanan yang sama, masing-masing dari layar yang berbeda.

| Peran | Perangkat | Pekerjaan utama |
| --- | --- | --- |
| Kasir | HP Android dan printer Bluetooth 58 mm | Membuat nota, menerima pembayaran, menyerahkan cucian |
| Petugas cuci | HP Android di ruang cuci | Mencari nota dan memajukan status |
| Pelanggan | Ponsel sendiri, lewat browser | Melihat status, tagihan, dan perkiraan selesai |
| Pemilik | Ponsel atau laptop | Memantau omzet, piutang, dan pesanan terlambat |

## Alur pesanan

Petugas butuh tahap yang rinci, sedangkan pelanggan hanya perlu tahu apakah cuciannya sudah bisa diambil.

*Diagram: Tujuh status di toko, empat status di layar pelanggan (alur status pesanan)*

Yang digerakkan kasir dan petugas cuci\
1\. Diterima\
2\. Dicuci\
3\. Dikeringkan\
4\. Disetrika\
5\. Dikemas\
6\. Siap\
7\. Selesai\
kasir mengirim pesan WhatsApp\
Yang dilihat pelanggan\
Diterima\
Diproses\
Siap\
Selesai\
status 1\
status 2 sampai 5\
status 6\
status 7

- **Tahap bisa dilewati.** Layanan cuci kering tanpa setrika melompat dari Dikeringkan ke Dikemas.
- **Ditahan adalah penanda, bukan tahap.** Noda sulit atau barang kurang menahan pesanan di tahapnya sampai kasir menghubungi pelanggan.
- **Pembayaran dicatat terpisah.** Nota berstatus Belum bayar, DP, atau Lunas, di tahap cuci mana pun.

## Fitur kasir dan petugas cuci

Rilis 1 memuat semua yang dibutuhkan untuk menerima, memproses, dan menyerahkan satu cucian.

| Fitur | Yang bisa dilakukan | Rilis |
| --- | --- | --- |
| Nota baru | Memilih layanan kiloan dan satuan dalam satu nota, dengan total otomatis | Rilis 1 |
| Pelanggan | Mencari lewat nama atau nomor HP, atau menambah pelanggan baru saat membuat nota | Rilis 1 |
| Pembayaran | Mencatat tunai, transfer, dan QRIS; menerima DP; menghitung kembalian | Rilis 1 |
| Struk dan label | Mencetak struk 58 mm dan label tiap kantong lewat printer Bluetooth | Rilis 1 |
| Kelola pelanggan | Melihat dan mengubah data pelanggan, menjual paket prabayar, dan memantau sisa kuotanya; uang paket langsung menjadi uang masuk | Rilis 1 |
| Ingatkan pelanggan | Menyaring pelanggan yang tidak mencuci 30, 60, atau 90 hari, lalu membuka WhatsApp dengan pengingat atau promo; kasir yang menekan kirim | Rilis 1 |
| Papan pesanan | Melihat pesanan per status, dengan yang terlambat di urutan teratas | Rilis 1 |
| Ubah status | Memajukan status satu pesanan atau beberapa sekaligus, dan mengisi nomor rak saat siap | Rilis 1 |
| Serah terima | Mencari nota, menagih sisa, lalu menandai selesai | Rilis 1 |
| Pesan selesai | Membuka WhatsApp setelah serah terima, dengan ucapan terima kasih dan tautan feedback | Rilis 1 |
| Pindai label | Membuka pesanan dengan memindai kode QR di label kantong, lalu langsung memajukan statusnya | Rilis 1 |
| Foto kondisi | Memotret noda atau kerusakan saat cucian diterima | Rilis 2 |
| Mode offline | Tetap membuat nota saat internet putus, lalu menyinkronkannya | Rilis 2 |
| Tutup kasir | Mencocokkan uang di laci dengan catatan tiap sif | Rilis 2 |

## Fitur pelanggan

Pelanggan membuka halaman lacak dari WhatsApp atau kode QR di struk, tanpa akun.

| Fitur | Yang bisa dilakukan | Rilis |
| --- | --- | --- |
| Halaman lacak | Melihat empat tahap pesanan dan perkiraan siap | Rilis 1 |
| Rincian nota | Melihat layanan, berat, total, dan sisa tagihan | Rilis 1 |
| Pesan WhatsApp | Menerima pesan saat nota dibuat, saat cucian siap, dan saat cucian diserahkan; kasir mengirimnya dari WhatsApp toko dengan teks yang sudah terisi | Rilis 1 |
| Chat laundry | Membuka WhatsApp toko dengan nomor nota sudah terisi | Rilis 1 |
| Promo di halaman lacak | Melihat diskon yang berjalan dan paket prabayar, lalu bertanya lewat WhatsApp; Pemilik memilih mana yang tampil | Rilis 1 |
| Feedback di web | Memberi bintang, memilih topik, dan menulis cerita singkat, satu kali per nota | Rilis 1 |
| Promo feedback | Mendapat diskon untuk cucian berikutnya setelah feedback terkirim, berapa pun bintangnya, satu kali per nomor pelanggan | Rilis 1 |
| Ulasan Google Maps | Membuka halaman ulasan toko setelah feedback terkirim, dengan cerita tadi sudah tersalin; sukarela dan tanpa imbalan | Rilis 1 |
| Bayar online | Melunasi sisa lewat QRIS di halaman lacak | Rilis 2 |
| Pengingat ambil | Menerima pengingat bila cucian belum diambil setelah beberapa hari | Rilis 2 |
| Akun dan poin | Melihat riwayat semua pesanan dan menukar poin | Nanti |

## Fitur pemilik

Pemilik terutama butuh tiga angka tiap hari: uang masuk, piutang, dan pesanan terlambat.

| Fitur | Yang bisa dilakukan | Rilis |
| --- | --- | --- |
| Layanan dan harga | Mengatur harga per kg atau per potong dan lama pengerjaan | Rilis 1 |
| Ringkasan harian | Melihat uang masuk, piutang, dan pesanan terlambat | Rilis 1 |
| Akun karyawan | Memberi akses kasir atau petugas cuci lewat email dan kata sandi, mengatur ulang verifikasi 2 langkah, dan melihat siapa mengubah apa | Rilis 1 |
| Laporan bulanan | Melihat uang masuk per layanan, pengeluaran per jenis, dan selisihnya, lalu mengunduhnya ke Excel | Rilis 1 |
| Diskon dan paket | Membuat potongan harga dengan masa berlaku, dan menjual paket kiloan prabayar | Rilis 1 |
| Stok bahan | Mencatat pembelian dan sisa deterjen, pewangi, dan plastik, dengan peringatan saat hampir habis | Rilis 1 |
| Pengeluaran | Mencatat modal bahan, listrik, gaji, sewa, perawatan, dan lainnya | Rilis 1 |
| Rentang tanggal | Memilih hari ini, 7 hari, bulan ini, bulan lalu, atau tanggal bebas di ringkasan, laporan, dan pengeluaran | Rilis 1 |
| Feedback pelanggan | Membaca semua feedback, dengan bintang 1 dan 2 ditandai supaya pelanggannya segera dihubungi | Rilis 1 |
| Tarif ekspres | Menambah biaya untuk cucian yang selesai lebih cepat | Rilis 2 |

## Aturan dan data inti

Sepuluh aturan ini perlu dikunci sebelum pemrograman, karena sulit diubah setelah ada data.

1. **Harga disalin ke nota.** Mengubah daftar harga tidak mengubah nota lama.
2. **Nota tidak dihapus.** Nota yang keliru dibatalkan dengan alasan dan nama pembatalnya.
3. **Pembayaran berupa daftar.** Satu nota bisa punya beberapa pembayaran, dan sisa selalu dihitung dari daftar itu.
4. **Setiap perubahan status tercatat.** Jam dan nama petugasnya dipakai untuk linimasa pelanggan dan laporan keterlambatan.
5. **Tautan lacak memakai kode acak.** Nomor nota mudah ditebak, sehingga tidak boleh menjadi alamat halaman.
6. **Halaman lacak menyembunyikan data pribadi.** Nama lengkap, nomor HP, dan alamat tidak ditampilkan.
7. **Satu nota memakai satu diskon.** Promo feedback tidak digabung dengan potongan lain.
8. **Diskon diberikan untuk feedback di web, bukan untuk ulasan Google.** [Google melarang](https://support.google.com/contributionpolicy/answer/7400114) diskon sebagai imbalan ulasan, dan ajakannya tampil untuk semua pelanggan, puas atau tidak.
9. **Membeli bahan otomatis tercatat sebagai pengeluaran.** Satu isian menambah stok dan modal sekaligus.
10. **Kode QR di label hanya berlaku di aplikasi toko.** Kode itu bukan tautan lacak pelanggan.

| Data | Isi pokok |
| --- | --- |
| Toko | Nama, alamat, nomor WhatsApp, jam buka |
| Karyawan | Nama, peran, email, kata sandi, kunci verifikasi 2 langkah |
| Pelanggan | Nama, nomor HP, catatan |
| Layanan | Nama, satuan, harga, lama pengerjaan |
| Pesanan | Nomor nota, kode lacak, pelanggan, waktu masuk, perkiraan siap, status, penanda ditahan, rak |
| Baris pesanan | Layanan, jumlah atau berat, harga saat itu |
| Pembayaran | Pesanan, jumlah, cara bayar, waktu, penerima |
| Riwayat status | Pesanan, status, waktu, petugas |
| Feedback dan promo | Pesanan, bintang, topik, cerita; nilai diskon, masa berlaku, nota yang memakainya |
| Diskon dan paket | Nama, potongan, syarat, masa berlaku; isi paket, sisa kilo tiap pelanggan |
| Pengeluaran | Tanggal, jenis, jumlah uang, cara bayar, pencatat |
| Stok bahan | Nama bahan, satuan, batas minimum, riwayat masuk dan keluar |

## Keputusan

Aplikasi ini dibuat untuk satu toko, dipakai di HP Android, tanpa antar jemput.

| Hal | Keputusan | Akibatnya |
| --- | --- | --- |
| Cakupan | Satu toko | Tidak perlu pendaftaran toko, langganan, atau pengelolaan cabang |
| Perangkat | HP Android dan printer 58 mm | Semua layar kasir dirancang untuk lebar 360 px dan dipakai satu tangan |
| WhatsApp | Dikirim manual oleh kasir | Tidak ada biaya per pesan; pesan terkirim hanya bila kasir menekan Kirim |
| Antar jemput | Tidak ada | Status Siap selalu berarti siap diambil di toko |

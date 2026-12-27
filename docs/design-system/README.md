# LaundryKu

Sistem desain untuk dua hal yang memakai data yang sama: layar kasir di toko, dan halaman lacak di ponsel pelanggan. Aplikasi ini dipakai banyak laundry dan cabangnya, di HP Android (lebar 360px) dengan printer 58 mm, tanpa antar jemput. Kasir bekerja cepat dengan tangan yang sering basah. Pelanggan hanya ingin tahu satu hal, yaitu kapan cuciannya bisa diambil.

Arah visualnya mengambil biru, biru muda, dan kuning hangat dari referensi yang diberikan. Nilai warna, komponen, dan tata letaknya dibuat baru untuk kebutuhan POS. Mereknya LaundryKu, ditulis dengan huruf biasa karena logo belum ada.

## Bahasa

- **Teks di layar, struk, dan pesan WhatsApp** memakai bahasa Indonesia.
- **Semua nama di kode** memakai bahasa Inggris: token, kelas CSS, komponen, variabel, tabel database, dan alamat halaman.
- Padanan istilahnya tetap: nota = `order`, pelanggan = `customer`, layanan = `service`, pembayaran = `payment`, karyawan = `employee`, rak = `shelf`.

## Prinsip

- **Total selalu terlihat.** Kasir tidak perlu menggulir untuk tahu jumlah tagihan.
- **Kuning berarti ambil sekarang.** Warna `highlight` hanya dipakai saat cucian siap atau ada yang harus ditindak.
- **Angka dulu.** Layar pemilik dibuka dengan satu angka besar, lalu grafik, lalu rincian.
- **Satu tombol biru per layar.** Kalau ada dua, salah satunya bukan langkah berikutnya.
- **Status dibaca dari kata.** Ikon dan warna membantu, tetapi kata yang memutuskan.

## Cara menulis

- Sapa pelanggan dengan **Anda**. Untuk kasir, langsung kata kerja: **Simpan nota**, **Cetak struk**.
- Sebut benda dengan kata di konter: nota, cucian, kiloan, satuan, sisa. Di layar, hindari *order*, *item*, *invoice*.
- Rupiah: `Rp75.600`, tanpa spasi dan desimal. Berat: `3,2 kg`. Waktu: `Sel 29 Des, 17.00`.
- Nomor nota: tanggal dan bulan masuk lalu urutan harian, `2712-018`. Tahun disimpan di data dan ikut tercetak di struk.
- Kesalahan menyebut jalan keluarnya: "Nomor kurang lengkap. Isi 10 sampai 13 angka."
- Pesan WhatsApp saat siap: "Cucian Anda di (nama laundry) sudah siap. Nota 2712-018, sisa Rp35.600. Lihat rincian: (tautan)"

## Warna

Halaman memakai `background`, isinya di atas `surface`. Aksi memakai `primary`. Setiap status punya pasangan latar dan teks sendiri:

| Status | Latar | Teks |
| --- | --- | --- |
| Diterima, Belum bayar, DP | `status-received` | `status-received-text` |
| Dicuci sampai Dikemas | `status-processing` | `status-processing-text` |
| Siap | `status-ready` | `status-ready-text` |
| Selesai, Lunas | `status-completed` | `status-completed-text` |
| Ditahan, Terlambat | `status-alert` | `status-alert-text` |

`border` hanya untuk pemisah. Tepi kolom input memakai `border-control` agar tetap terlihat di layar HP murah.

## Huruf

Plus Jakarta Sans untuk semua layar, dengan angka selebar sama (`tabular-nums`) supaya kolom harga lurus. Ukuran terkecil 13px. Struk dan label termal memakai huruf monospace bawaan perangkat.

## Ruang dan bentuk

Jarak kelipatan 4. Kontrol di layar pelanggan minimal `touch` (48px), kontrol utama kasir `touch-pos` (56px), dan tombol jumlah di dalam nota 44px. Kartu memakai `radius-lg`, tombol dan input `radius-md`, chip `radius-sm`. Kedalaman dibuat dengan warna latar dan garis, tanpa bayangan.

## Maskot

Panda LaundryKu memakai handuk kuning di kepala dan celemek biru. 19 posenya ada di kanvas "LaundryKu UI kit", halaman Mascot.

- **Tidak dipakai di layar kerja dan keuangan**, misalnya nota, pesanan, laporan, dan pengeluaran. Layar itu harus tenang dan cepat dibaca.
- **Besar di layar kabar**, misalnya masuk, nota tersimpan, cucian selesai, halaman lacak, dan feedback.
- Ekspresinya mengikuti isi layar: `curious` saat meminta kode, `celebrating` saat nota tersimpan, `sad` saat koneksi putus.
- `sky` dan `blush` khusus ilustrasi. Jangan dipakai untuk tombol, teks, atau status.

## Grafik

- Batang satu warna `primary` untuk satu ukuran. Batang pembanding memakai biru muda, dan batang hari ini memakai `primary`.
- Satu sumbu saja. Nilai penting ditulis langsung di atas batang.
- Setiap grafik punya angka yang sama dalam bentuk teks di layar yang sama.

## Ikon

Lucide (lisensi ISC), garis 2px, 20px di tombol dan 14px di chip. Ikon selalu ditemani teks, kecuali tombol kurang, tambah, dan hapus angka yang diberi `aria-label`. Tidak memakai emoji.

## Memakai komponen

Komponen berupa kelas CSS di `components/bundle.css`, dengan awalan `pl-` di dalam pembungkus `class="pl"`. Contoh markup ada di `preview.html` tiap komponen. Berkas itu memerlukan nilai dari `tokens.json` sebagai variabel CSS, misalnya `--primary`, `--space-4`, dan `--font-sans`.

Harga, nama, dan nomor di semua contoh adalah data contoh.

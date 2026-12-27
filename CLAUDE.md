# LaundryKu

POS untuk banyak laundry, masing-masing dengan cabang, beserta halaman lacak pelanggan. PWA, dipakai kasir di HP Android dengan printer Bluetooth 58 mm.

Baca sebelum bekerja: `docs/features.md` (fitur dan aturan), `docs/architecture.md`, `docs/design-system/README.md`, `docs/screens/README.md` (gambar acuan tiap layar).

## Perintah

- `pnpm run check`: lint, tipe, tes unit, dan batas lapisan. Wajib lolos sebelum selesai.
- `pnpm run test:integration`: butuh PostgreSQL, lihat `TEST_DATABASE_URL` di `README.md`.
- `pnpm run db:generate`: membuat migrasi setelah `src/server/db/schema.ts` berubah. Migrasi lama tidak diubah. Tabel baru dipasangi pemicu `set_updated_at` dan `log_change`.
- `pnpm run db:rehearse`: mencoba migrasi pada salinan database di `.env`, tanpa mengubah aslinya.

## Arsitektur

- `app` ke `features`, lalu lewat tRPC ke `modules`. Modul tidak mengenal Next.js, React, atau tRPC.
- Tiap modul: `contract.ts` (Zod, aman untuk browser), `domain.ts` (murni), `repository.ts` (satu-satunya yang menyentuh tabel), `service.ts` (hak akses, transaksi), `index.ts` (pintu publik).
- Layar toko memakai tRPC dan React Query. Halaman `/t/[code]` dirender di server.
- Jangan memakai Server Action untuk mengubah data. Unduhan berkas boleh memakai route handler.
- Contoh yang ditiru: `modules/orders`, `features/orders`, `server/trpc/routers/orders.ts`.
- `tests/architecture.test.ts` menjaga batas ini. Jangan melonggarkannya tanpa bertanya.

## Laundry dan cabang

- `businesses` adalah laundry, `shops` adalah cabangnya. Karyawan dan daftar layanan milik laundry. Harga, jam buka, pelanggan, pesanan, paket, promo, stok, dan uang milik cabang.
- Prosedur yang menyentuh data cabang memakai `shopProcedure`, dan servicenya menerima `ShopActor` dari `enterShop`. Setiap query menyaring `shop_id`.
- Tabel baru milik cabang wajib punya `shop_id` dan kunci asing gabungan `(shop_id, id)`. Tes `tests/integration/tenancy.test.ts` gagal bila lupa. Prosedur baru ditambahkan ke percobaan di `tests/integration/procedures.test.ts`.
- Cabang milik laundry lain dijawab `NOT_FOUND`, bukan `FORBIDDEN`.
- Tanggal siap dihitung dengan `promiseReady` dari jam buka cabang, lalu disimpan di pesanan.

## Aturan yang tidak boleh dilanggar

- Uang adalah bilangan bulat rupiah. Total dan sisa dihitung server dari database, tidak pernah dari kiriman HP.
- Nota dan pembayaran memakai ID yang dibuat di HP. Permintaan yang sama dua kali menghasilkan satu data.
- Setiap service memanggil `authorize`. Menyembunyikan tombol bukan perlindungan.
- Nota dan pembayaran tidak dihapus, tetapi dibatalkan dengan alasan.
- Satu nota memakai satu diskon. Diskon diberikan untuk feedback di web, tidak pernah untuk ulasan Google.
- Kuota paket dipotong di transaksi yang sama dengan nota, dari paket yang lebih dulu berakhir. Sisanya selalu dihitung, tidak disimpan.
- Pilihan cabang hanya ada di menu nama cabang di atas layar. Jangan menambah pilihan cabang di tiap layar Pengaturan.
- Pengingat pelanggan dikirim satu per satu, tidak otomatis, dan tidak kepada yang menolak.
- Halaman lacak tidak menampilkan nama lengkap, nomor HP, atau alamat.
- QR di label berisi ID pesanan dan nomor kantong, bukan tautan lacak.
- WhatsApp dibuka lewat `wa.me` dan dikirim sendiri oleh kasir.
- Verifikasi 2 langkah opsional. Jangan mewajibkannya untuk membuka layar apa pun.
- Halaman daftar dan lupa kata sandi menjawab sama, terdaftar atau tidak.
- Jangan menulis kunci, kata sandi, atau data pelanggan ke log maupun repositori.

## Bahasa

- Kode, tabel, kolom, berkas, log, dan pesan commit: bahasa Inggris.
- Semua yang dibaca orang di layar, struk, dan WhatsApp: bahasa Indonesia. Pelanggan disapa "Anda".
- Nilai dari database diterjemahkan di `labels.ts`, tidak ditampilkan mentah.

## Tampilan

- Pakai token di `src/app/globals.css`. Jangan menulis warna langsung.
- Satu tombol biru per layar. Kuning hanya untuk siap diambil. Kontrol utama 56 px, lainnya minimal 48 px.
- Panda hanya di layar kabar (masuk, nota tersimpan, diserahkan, lacak, feedback), tidak di layar kerja dan keuangan.
- Setiap layar punya keadaan memuat, kosong, gagal, dan koneksi putus.
- Warna harus terbaca di mode terang dan gelap; keduanya diatur di token yang sama.
- Setiap isian punya contoh teks (placeholder), tanpa menggantikan labelnya.

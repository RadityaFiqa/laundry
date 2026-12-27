# LaundryKu

POS laundry satu toko dan halaman lacak pelanggan. PWA, dipakai kasir di HP Android dengan printer Bluetooth 58 mm.

Baca sebelum bekerja: `docs/features.md` (fitur dan aturan), `docs/architecture.md`, `docs/design-system/README.md`, `docs/screens/README.md` (gambar acuan tiap layar).

## Perintah

- `pnpm run check`: lint, tipe, tes unit, dan batas lapisan. Wajib lolos sebelum selesai.
- `pnpm run test:integration`: butuh PostgreSQL, lihat `TEST_DATABASE_URL` di `README.md`.
- `pnpm run db:generate`: membuat migrasi setelah `src/server/db/schema.ts` berubah.

## Arsitektur

- `app` ke `features`, lalu lewat tRPC ke `modules`. Modul tidak mengenal Next.js, React, atau tRPC.
- Tiap modul: `contract.ts` (Zod, aman untuk browser), `domain.ts` (murni), `repository.ts` (satu-satunya yang menyentuh tabel), `service.ts` (hak akses, transaksi), `index.ts` (pintu publik).
- Layar toko memakai tRPC dan React Query. Halaman `/t/[code]` dirender di server.
- Jangan memakai Server Action untuk mengubah data. Unduhan berkas boleh memakai route handler.
- Contoh yang ditiru: `modules/orders`, `features/orders`, `server/trpc/routers/orders.ts`.
- `tests/architecture.test.ts` menjaga batas ini. Jangan melonggarkannya tanpa bertanya.

## Aturan yang tidak boleh dilanggar

- Uang adalah bilangan bulat rupiah. Total dan sisa dihitung server dari database, tidak pernah dari kiriman HP.
- Nota dan pembayaran memakai ID yang dibuat di HP. Permintaan yang sama dua kali menghasilkan satu data.
- Setiap service memanggil `authorize`. Menyembunyikan tombol bukan perlindungan.
- Nota dan pembayaran tidak dihapus, tetapi dibatalkan dengan alasan.
- Satu nota memakai satu diskon. Diskon diberikan untuk feedback di web, tidak pernah untuk ulasan Google.
- Halaman lacak tidak menampilkan nama lengkap, nomor HP, atau alamat.
- QR di label berisi ID pesanan dan nomor kantong, bukan tautan lacak.
- WhatsApp dibuka lewat `wa.me` dan dikirim sendiri oleh kasir.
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

# Sistem Manajemen Laundry (Modular Monolith)

Aplikasi manajemen laundry berbasis web modern yang siap dikembangkan dengan arsitektur modular monolith. Proyek ini memisahkan `backend` (Go, Gin, pgx, SQLC) dan `frontend` (Next.js 15, TypeScript, Tailwind CSS, TanStack Query) secara bersih dan andal.

---

## 🛠️ Stack Teknologi

### Backend
* **Go** - Bahasa utama (kinerja tinggi & type-safe)
* **Gin** - HTTP web framework
* **PostgreSQL** & **pgx/v5** - Database relasional & driver performan tinggi
* **SQLC** - Type-safe Go query compiler dari raw SQL
* **Goose** - Database migration tool
* **JWT Authentication** - Keamanan sesi menggunakan cookies `HttpOnly`
* **Log/Slog** - Structured logging bawaan Go
* **go-playground/validator** - Validasi request DTO

### Frontend
* **Next.js 15** - React Framework (App Router, Client-Side Rendering)
* **TypeScript** - Keamanan tipe pemrograman
* **Tailwind CSS** & **shadcn/ui** - Sistem styling & komponen modern
* **TanStack Query (v5)** - Sesi sinkronisasi & cache data API
* **React Hook Form** & **Zod** - Manajemen input & validasi form klien
* **Axios** - HTTP client dengan request interceptor token refresh otomatis

---

## 📁 Struktur Monorepo

```
laundry-app/
├── backend/
│   ├── cmd/
│   │   ├── api/            # Entrypoint utama web server backend
│   │   ├── migrate/        # Command Line tool migrasi goose
│   │   └── seed/           # Seeder data mock lokal
│   ├── db/
│   │   ├── migrations/     # File migrasi SQL Goose
│   │   ├── queries/        # SQL query yang dicompile oleh SQLC
│   │   └── sqlc/           # Go code hasil compile SQLC
│   └── internal/
│       ├── auth/           # Modul Otentikasi
│       ├── customers/      # Modul Pelanggan
│       ├── expenses/       # Modul Pengeluaran
│       ├── orders/         # Modul Pesanan (Status, Transaksi, Sequence)
│       ├── payments/       # Modul Pembayaran (Validasi sisa tagihan)
│       ├── reports/        # Modul Laporan & Dashboard
│       ├── services/       # Modul Layanan & Harga
│       ├── users/          # Modul Pengaturan Karyawan (Kasir)
│       └── shared/         # Shared infrastructure (CORS, Rate Limiter, Logger, DB Pool, TxManager)
├── frontend/
│   ├── src/
│   │   ├── app/            # Pages & Routing Next.js (Dashboard, Orders, dll)
│   │   ├── components/     # UI reusable components & AuthGuard
│   │   ├── hooks/          # Custom hooks (useAuth)
│   │   ├── lib/            # Axios API config, format Rupiah & tanggal Indo
│   │   └── providers/      # QueryClientProvider & Toaster provider
├── nginx/
│   └── nginx.conf          # Reverse proxy routing (/api/v1 -> backend, / -> frontend)
├── docker-compose.yml      # Orkestrasi container (Postgres, Backend, Frontend, Nginx)
├── Makefile                # Shortcut command development
└── .env                    # Environment configurations
```

---

## 🔐 Matriks Akses Peran (Role Hierarchy)

| Modul / Fitur | OWNER | CASHIER |
|---|:---:|:---:|
| **Dashboard Stats** | ✅ | ✅ |
| **Transaksi & Order (CRUD)** | ✅ | ✅ |
| **Pencatatan Pembayaran** | ✅ | ✅ |
| **Data Pelanggan (CRUD)** | ✅ | ✅ |
| **Daftar Layanan & Harga (Read)** | ✅ | ✅ |
| **Kelola Layanan & Harga (Write)** | ✅ | ❌ |
| **Pengeluaran Toko (CRUD)** | ✅ | ❌ |
| **Laporan Omset & Laba Bersih** | ✅ | ❌ |
| **Pengaturan Karyawan (User CRUD)**| ✅ | ❌ |

---

## 🚀 Cara Menjalankan Aplikasi

Aplikasi dapat dijalankan secara instan menggunakan Docker Compose, atau secara manual di lokal untuk keperluan development.

### Opsi A: Menggunakan Docker Compose (Rekomendasi)

1. Salin file environment:
   ```bash
   cp .env.example .env
   ```
2. Jalankan docker compose:
   ```bash
   docker-compose up --build
   ```
3. Nginx akan mengarahkan port HTTP default (`http://localhost`). Selesai!

### Opsi B: Menjalankan Secara Lokal (Development)

#### 1. Persiapan Database
1. Pastikan Anda memiliki PostgreSQL berjalan di sistem lokal Anda.
2. Buat database baru bernama `laundry_db`.
3. Sesuaikan isi file `.env` dengan kredensial database lokal Anda.

#### 2. Jalankan Backend
```bash
cd backend
go run cmd/api/main.go
```
* backend akan melakukan migrasi database up dan melakukan seed user `OWNER` secara otomatis pada port `8080`.
* User seeder default:
  * **Email**: `owner@laundry.local`
  * **Password**: `owner_password_secure_998` (Dapat diubah di `.env`)

#### 3. Jalankan Seeder Tambahan (Optional)
Untuk mengisi data simulasi pelanggan dan menu layanan harga ke database, jalankan seeder:
```bash
cd backend
go run cmd/seed/main.go
```

#### 4. Jalankan Frontend
```bash
cd frontend
npm install
npm run dev
```
* Buka browser pada `http://localhost:3000`.

---

## 🛠️ Perintah Makefile (Shortcut)

Tersedia Makefile di root proyek untuk mempermudah development:
* `make docker-up` - Menjalankan docker-compose daemon.
* `make docker-down` - Menghentikan docker-compose.
* `make migrate-up` - Menjalankan migrasi database ke versi terbaru.
* `make migrate-down` - Mengembalikan satu langkah migrasi database.
* `make sqlc-generate` - Mengompilasi queries SQL ke source code Go.
* `make backend-test` - Menjalankan test unit Go.

---

## 🖨️ Fitur Cetak Struk (Simulasi Thermal)

Aplikasi memiliki fitur pratinjau struk belanja yang dioptimalkan khusus untuk printer thermal (ukuran **58mm** dan **80mm**).
* Gaya layout menggunakan `@media print` CSS monospace font dengan garis pembatas putus-putus (`border-dashed`).
* Sembunyikan elemen UI dashboard (Sidebar, Header, Button) secara otomatis saat dialog cetak browser dipicu.

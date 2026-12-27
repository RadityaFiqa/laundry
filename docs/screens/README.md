# Layar

Gambar acuan 390 x 844. `[shop]` adalah kode cabang di alamat. Angka dan nama di dalamnya adalah contoh.

| No | Layar | Berkas | Alamat | Tahap |
| --- | --- | --- | --- | --- |
| 1 | Masuk | `01-login.png` | `/login` | 1 |
| 2 | Verifikasi 2 langkah | `02-two-factor.png` | `/login/verify` | 1 |
| 3 | Pasang verifikasi | `03-setup-two-factor.png` | `/s/[shop]/settings/security/two-factor` | 1 |
| 4 | Pesanan | `04-orders.png` | `/s/[shop]/orders` | 3 |
| 5 | Pindai label | `05-scan-label.png` | `/s/[shop]/scan` | 3 |
| 6 | Nota baru | `06-new-order.png` | `/s/[shop]/orders/new` | 2 |
| 7 | Pilih pelanggan | `07-select-customer.png` | `/s/[shop]/orders/new/customer` | 2 |
| 8 | Isi berat | `08-enter-weight.png` | `/s/[shop]/orders/new/weight` | 2 |
| 9 | Periksa nota | `09-review-order.png` | `/s/[shop]/orders/new/review` | 2 |
| 10 | Bayar | `10-payment.png` | `/s/[shop]/orders/new/payment` | 2 |
| 11 | Nota tersimpan | `11-order-saved.png` | `/s/[shop]/orders/[id]/saved` | 2 |
| 12 | Ubah beberapa pesanan | `12-bulk-status.png` | `/s/[shop]/orders/bulk` | 3 |
| 13 | Detail pesanan | `13-order-detail.png` | `/s/[shop]/orders/[id]` | 3 |
| 14 | Tandai siap | `14-mark-ready.png` | `/s/[shop]/orders/[id]/ready` | 3 |
| 15 | Serah terima | `15-handover.png` | `/s/[shop]/orders/[id]/handover` | 3 |
| 16 | Cucian diserahkan, pesan selesai | `16-handover-done.png` | `/s/[shop]/orders/[id]/completed` | 5 |
| 17 | Lacak, sedang diproses | `17-tracking-processing.png` | `/t/[code]` | 4 |
| 18 | Lacak, siap diambil | `18-tracking-ready.png` | `/t/[code]` | 4 |
| 19 | Lacak, promo yang tersedia | `19-tracking-promotions.png` | `/t/[code]/promotions` | 5 |
| 20 | Feedback di web | `20-feedback.png` | `/t/[code]/feedback` | 5 |
| 21 | Feedback terkirim, promo dan Google Maps | `21-feedback-sent.png` | `/t/[code]/feedback/sent` | 5 |
| 22 | Periksa nota dengan promo | `22-review-order-promo.png` | `/s/[shop]/orders/new/review` | 5 |
| 23 | Ringkasan harian | `23-dashboard.png` | `/s/[shop]/dashboard` | 6 |
| 24 | Pilih rentang tanggal | `24-date-range-picker.png` | komponen, bukan halaman | 6 |
| 25 | Feedback pelanggan | `25-feedback-inbox.png` | `/s/[shop]/feedback` | 5 |
| 26 | Laporan | `26-monthly-report.png` | `/s/[shop]/reports` | 6 |
| 27 | Pengeluaran | `27-expenses.png` | `/s/[shop]/expenses` | 6 |
| 28 | Catat pengeluaran | `28-add-expense.png` | `/s/[shop]/expenses/new` | 6 |
| 29 | Stok bahan | `29-supplies.png` | `/s/[shop]/supplies` | 6 |
| 30 | Diskon dan paket | `30-promotions.png` | `/s/[shop]/promotions` | 5 |
| 31 | Buat diskon atau paket | `31-promotion-edit.png` | `/s/[shop]/promotions/new` | 5 |
| 32 | Layanan dan harga | `32-services.png` | `/s/[shop]/settings/services` | 6 |
| 33 | Karyawan | `33-employees.png` | `/s/[shop]/settings/employees` | 1 |
| 34 | Pengaturan | `34-settings.png` | `/s/[shop]/settings` | 6 |
| 35 | Feedback dan promo | `35-promo-settings.png` | `/s/[shop]/settings/feedback` | 5 |
| 36 | Struk dan label 58 mm | `36-print-templates.png` | cetakan | 2 |

## Fase 2 dan kuota paket

Semua layar ini sudah dibuat, kecuali pilihan cabang di layar 62.

| No | Layar | Berkas | Alamat | Tahap |
| --- | --- | --- | --- | --- |
| 37 | Pelanggan | `37-customers.png` | `/s/[shop]/customers` | 8 |
| 38 | Detail pelanggan | `38-customer-detail.png` | `/s/[shop]/customers/[id]` | 8 |
| 39 | Ubah pelanggan | `39-customer-edit.png` | `/s/[shop]/customers/[id]/edit` | 8 |
| 40 | Pelanggan dengan paket | `40-package-holders.png` | `/s/[shop]/customers?show=package` | 8 |
| 41 | Pemakaian paket | `41-package-detail.png` | `/s/[shop]/customers/packages/[id]` | 8 |
| 42 | Jual paket | `42-sell-package.png` | `/s/[shop]/customers/packages/new` | 5 |
| 43 | Nota baru, punya paket | `43-new-order-package.png` | `/s/[shop]/orders/new` | 5 |
| 44 | Periksa nota dengan paket | `44-review-order-package.png` | `/s/[shop]/orders/new/review` | 5 |
| 45 | Periksa nota, kuota kurang | `45-review-order-package-short.png` | `/s/[shop]/orders/new/review` | 5 |
| 46 | Lacak, sisa paket | `46-tracking-package.png` | `/t/[code]` | 5 |
| 47 | Lama tidak mencuci | `47-inactive-customers.png` | `/s/[shop]/customers?show=away` | 9 |
| 48 | Kirim pengingat | `48-send-reminder.png` | `/s/[shop]/customers/remind` | 9 |
| 49 | Atur pengingat | `49-reminder-settings.png` | `/s/[shop]/settings/reminders` | 9 |

## Akun dan cabang

Nama cabang di atas layar adalah menu pindah cabang. Pengaturan selalu mengikuti cabang yang dibuka, jadi pilihan cabang di layar 62 sengaja tidak dibuat.

| No | Layar | Berkas | Alamat | Tahap |
| --- | --- | --- | --- | --- |
| 50 | Daftarkan laundry | `50-register-business.png` | `/register` | ada |
| 51 | Karyawan bergabung | `51-join-business.png` | `/join/[code]` | ada |
| 52 | Menunggu persetujuan | `52-register-pending.png` | setelah `/join/[code]` | ada |
| 53 | Lupa kata sandi | `53-forgot-password.png` | `/forgot-password` | ada |
| 54 | Tautan terkirim | `54-reset-link-sent.png` | setelah `/forgot-password` | ada |
| 55 | Buat kata sandi baru | `55-new-password.png` | `/set-password#token` | ada |
| 56 | Setujui karyawan | `56-approve-employee.png` | `/s/[shop]/settings/employees` | ada |
| 57 | Detail karyawan | `57-employee-detail.png` | `/s/[shop]/settings/employees/[id]` | 1 |
| 58 | Keamanan akun | `58-account-security.png` | `/s/[shop]/settings/security` | 1 |
| 59 | Pilih cabang | `59-switch-shop.png` | `/shops` | ada |
| 60 | Tambah atau ubah cabang | `60-shop-edit.png` | `/shops/new`, `/s/[shop]/settings/shop` | 1 |
| 61 | Jam buka per hari | `61-opening-hours.png` | `/s/[shop]/settings/hours` | ada |
| 62 | Harga per cabang | `62-service-prices.png` | `/s/[shop]/settings/services` | 6 |
| 63 | Ringkasan semua cabang | `63-all-shops-dashboard.png` | `/dashboard` | 6 |

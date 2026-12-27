# PaymentSummary

Merangkum tagihan dari subtotal sampai angka yang harus dibayar sekarang.

- Baris terakhir selalu angka yang ditagih saat ini: **Total** bila belum ada pembayaran, **Sisa** bila sudah DP, **Lunas** bila nol.
- Diskon muncul hanya bila ada nilainya.
- Rupiah tanpa spasi dan tanpa desimal: `Rp75.600`.

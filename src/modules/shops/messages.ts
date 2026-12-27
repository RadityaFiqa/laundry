import { formatRupiah } from "@/shared/lib/format";

export const DEFAULT_MESSAGES = {
  messageSaved:
    "Halo {nama}, nota {nota} di {toko} sudah kami catat. Total {total}, {bayar}. Perkiraan siap {siap}. Lihat statusnya: {tautan}",
  messageReady:
    "Halo {nama}, cucian Anda di {toko} sudah siap diambil. Nota {nota}, {bayar}. Rincian: {tautan}",
  messageCompleted:
    "Halo {nama}, cucian nota {nota} sudah selesai dan sudah Anda terima. Terima kasih!\n\nBagaimana hasilnya? Isi feedback singkat di sini: {tautan}\n\n{promo}",
  reminderMessage:
    "Halo {nama}, ini {toko}. Sudah lama Anda tidak mampir.\n\nAda diskon {nilai} untuk cucian berikutnya, berlaku sampai {tanggal}. Sebutkan nama Anda di kasir, diskonnya langsung muncul.\n\nTidak ingin menerima pesan seperti ini? Balas STOP.",
};

/** For an order that only sold a prepaid package. */
export const PACKAGE_MESSAGE =
  "Halo {nama}, paket prabayar Anda di {toko} sudah aktif. Nota {nota}, total {total}, {bayar}. Lihat sisa kilonya: {tautan}";

export type MessageValues = {
  customerName: string;
  shopName: string;
  orderNumber: string;
  total: number;
  balanceDue: number;
  due: string;
  link: string;
  /** Null when there is nothing to promise. */
  voucherAmount: number | null;
};

export function fillMessage(template: string, values: MessageValues) {
  const words: Record<string, string> = {
    "{nama}": values.customerName,
    "{toko}": values.shopName,
    "{nota}": values.orderNumber,
    "{total}": formatRupiah(values.total),
    "{bayar}": values.balanceDue > 0 ? `sisa ${formatRupiah(values.balanceDue)}` : "sudah lunas",
    "{siap}": values.due,
    "{tautan}": values.link,
    "{promo}": values.voucherAmount
      ? `Setelah terkirim, Anda mendapat diskon ${formatRupiah(values.voucherAmount)} untuk cucian berikutnya.`
      : "",
  };
  // One pass, so a customer name that looks like a placeholder is left alone.
  return template.replace(/\{[a-z]+\}/g, (word) => words[word] ?? word).trim();
}

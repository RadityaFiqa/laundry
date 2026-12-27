import type { TimeZone } from "@/modules/shops/contract";

export const TIME_ZONE_LABEL: Record<TimeZone, string> = {
  "Asia/Jakarta": "WIB (Jakarta)",
  "Asia/Makassar": "WITA (Makassar)",
  "Asia/Jayapura": "WIT (Jayapura)",
};

export const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"] as const;

export const workloadText = ({ running, late }: { running: number; late: number }) =>
  running === 0
    ? "Tidak ada pesanan berjalan"
    : `${running} pesanan berjalan${late > 0 ? `, ${late} terlambat` : ""}`;

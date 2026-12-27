import { DEFAULT_HOURS } from "@/modules/shops/domain";

/** Example data for development and tests. Real laundries fill this in when they register. */
export const SHOP = {
  address: "Jl. Contoh No. 1, Jakarta",
  whatsapp: "6280000000000",
  timeZone: "Asia/Jakarta",
  googleReviewUrl: "https://www.google.com/maps",
  feedbackVoucherEnabled: true,
  feedbackVoucherAmount: 5_000,
  feedbackVoucherValidDays: 30,
};

export const SERVICES = [
  { name: "Cuci setrika", unit: "kg", price: 8_000, turnaroundDays: 2 },
  { name: "Cuci kering", unit: "kg", price: 6_000, turnaroundDays: 1 },
  { name: "Setrika saja", unit: "kg", price: 5_000, turnaroundDays: 1 },
  { name: "Kemeja", unit: "piece", price: 10_000, turnaroundDays: 2 },
  { name: "Bed cover", unit: "piece", price: 30_000, turnaroundDays: 2 },
  { name: "Selimut", unit: "piece", price: 20_000, turnaroundDays: 2 },
  { name: "Sepatu", unit: "pair", price: 35_000, turnaroundDays: 3 },
] as const;

export const HOURS = DEFAULT_HOURS;

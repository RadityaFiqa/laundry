/**
 * Starting data for the shop. Address, number, hours, and prices are EXAMPLES: change them here
 * before `pnpm run shop:setup`, or later in the app under Pengaturan.
 */
export const SHOP = {
  name: "LaundryKu",
  address: "Jl. Contoh No. 1, Jakarta",
  whatsapp: "6280000000000",
  openingHours: "Setiap hari, 08.00 - 20.00",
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

/** Later rows get a later time, so lists keep this order. */
export const serviceRows = () =>
  SERVICES.map((service, index) => ({ ...service, createdAt: new Date(Date.now() + index) }));

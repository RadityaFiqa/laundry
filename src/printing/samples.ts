import { buildLabel, buildReceipt } from "./documents";

/** Made-up data for trying out a printer. */
const shared = {
  orderNumber: "2712-018",
  customerName: "Pak Andi",
  dueAt: new Date("2026-12-29T17:00:00+07:00"),
  timeZone: "Asia/Jakarta",
};

export const sampleReceipt = () =>
  buildReceipt({
    ...shared,
    shopName: "LaundryKu",
    whatsapp: "0800-0000-0000",
    receivedAt: new Date("2026-12-27T15:10:00+07:00"),
    items: [
      { name: "Cuci setrika", unit: "kg", quantity: 3.2, unitPrice: 8000, subtotal: 25_600 },
      { name: "Kemeja", unit: "piece", quantity: 2, unitPrice: 10_000, subtotal: 20_000 },
      { name: "Bed cover", unit: "piece", quantity: 1, unitPrice: 30_000, subtotal: 30_000 },
    ],
    total: 75_600,
    payments: [{ label: "DP tunai", amount: 40_000 }],
    balanceDue: 35_600,
    trackingUrl: "https://laundryku-solo.my.id/t/contoh0000000000000000",
  });

export const sampleLabel = () =>
  buildLabel({
    ...shared,
    orderId: "00000000-0000-4000-8000-000000000018",
    bag: 1,
    bagCount: 2,
    summary: "Cuci setrika 3,2 kg",
  });

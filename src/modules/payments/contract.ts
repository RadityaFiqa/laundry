import { z } from "zod";

export const paymentMethodSchema = z.enum(["cash", "qris", "transfer"]);
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

/** The id is made on the phone, so the same tap sent twice is stored once. */
export const paymentInput = z.object({
  id: z.uuid(),
  method: paymentMethodSchema,
  amount: z.int().min(1, "Isi jumlah uang.").max(1_000_000_000),
});
export type PaymentInput = z.infer<typeof paymentInput>;

export const reasonSchema = z.string().trim().min(3, "Tulis alasannya.").max(200);

export const paymentSchema = z.object({
  id: z.uuid(),
  method: paymentMethodSchema,
  amount: z.int(),
  paidAt: z.iso.datetime(),
  receivedBy: z.string(),
  voidReason: z.string().nullable(),
});
export type Payment = z.infer<typeof paymentSchema>;

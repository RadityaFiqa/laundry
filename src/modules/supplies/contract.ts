import { z } from "zod";

const amount = z
  .number()
  .min(0)
  .max(1_000_000)
  .refine((value) => Number.isInteger(Math.round(value * 1e6) / 1e4), "Paling banyak dua desimal.");

export const supplyInput = z.object({
  name: z.string().trim().min(1, "Isi nama bahan.").max(40),
  unit: z.string().trim().min(1, "Isi satuannya.").max(15),
  lowStockThreshold: amount,
  isActive: z.boolean(),
});
export type SupplyInput = z.output<typeof supplyInput>;

export const purchaseInput = z.object({
  id: z.uuid(),
  quantity: amount.refine((value) => value > 0, "Isi banyaknya."),
});

/** What someone counted on the shelf. Repeating the same count changes nothing. */
export const countInput = z.object({
  counts: z
    .array(z.object({ id: z.uuid(), onHand: amount }))
    .min(1)
    .max(100),
});
export type CountInput = z.output<typeof countInput>;

export const supplySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  unit: z.string(),
  lowStockThreshold: z.number(),
  isActive: z.boolean(),
  onHand: z.number(),
  isLow: z.boolean(),
});
export type Supply = z.infer<typeof supplySchema>;

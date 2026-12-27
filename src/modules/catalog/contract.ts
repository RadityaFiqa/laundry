import { z } from "zod";

export const serviceUnitSchema = z.enum(["kg", "piece", "pair"]);

export const serviceInput = z.object({
  name: z.string().trim().min(1, "Isi nama layanan.").max(40),
  unit: serviceUnitSchema,
  price: z.int("Isi harga dalam rupiah.").min(0).max(100_000_000),
  turnaroundDays: z.int("Isi lama pengerjaan.").min(0).max(60),
  isActive: z.boolean(),
});
export type ServiceInput = z.output<typeof serviceInput>;

export const serviceSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  unit: serviceUnitSchema,
  price: z.int(),
  turnaroundDays: z.int(),
  isActive: z.boolean(),
});
export type Service = z.infer<typeof serviceSchema>;

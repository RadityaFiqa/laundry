import { z } from "zod";
import { shopDetailsSchema } from "@/modules/identity/contract";

export const createShopInput = shopDetailsSchema;
export type CreateShopInput = z.output<typeof createShopInput>;

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Isi jam dengan benar.");

/** ISO weekday: 1 is Monday, 7 is Sunday. Days that are left out are closed. */
export const openingHoursSchema = z
  .array(
    z
      .object({ weekday: z.int().min(1).max(7), opensAt: clock, closesAt: clock })
      .refine((day) => day.closesAt > day.opensAt, "Jam tutup harus setelah jam buka."),
  )
  .min(1, "Pilih minimal satu hari buka.")
  .refine((days) => new Set(days.map((d) => d.weekday)).size === days.length, "Hari ganda.");
export type OpeningHours = z.infer<typeof openingHoursSchema>;

export const shopListSchema = z.array(z.object({ code: z.string(), name: z.string() }));

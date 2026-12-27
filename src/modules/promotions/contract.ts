import { z } from "zod";
import { type Day, isDay } from "@/shared/lib/dates";

export const daySchema = z.custom<Day>(isDay, "Tanggal belum benar.");

/** Kilos and pieces with at most one decimal. */
export const quantitySchema = z
  .number("Isi jumlahnya.")
  .positive("Isi jumlahnya.")
  .max(9999)
  .refine(
    (value) => Math.abs(value * 10 - Math.round(value * 10)) < 1e-6,
    "Pakai satu angka di belakang koma.",
  )
  .transform((value) => Math.round(value * 10) / 10);

/** One order uses one of these, never two. */
export const benefitInput = z.object({
  kind: z.enum(["promotion", "voucher", "package"]),
  id: z.uuid(),
});
export type BenefitInput = z.infer<typeof benefitInput>;

export const benefitOptionSchema = benefitInput.extend({
  label: z.string(),
  detail: z.string(),
  /** What it takes off this order. */
  amount: z.int(),
  /** Why it cannot be used on this order, or null when it can. */
  blocked: z.string().nullable(),
});
export type BenefitOption = z.infer<typeof benefitOptionSchema>;

const promotionFields = z.object({
  name: z.string().trim().min(1, "Isi nama diskon.").max(60),
  percentOff: z
    .int()
    .min(1, "Isi 1 sampai 100 persen.")
    .max(100, "Isi 1 sampai 100 persen.")
    .nullable(),
  amountOff: z.int().min(1, "Isi nilai diskon.").max(100_000_000).nullable(),
  minSubtotal: z.int().min(0).max(100_000_000),
  serviceId: z.uuid().nullable(),
  startsOn: daySchema,
  endsOn: daySchema.nullable(),
  isActive: z.boolean(),
  showOnTracking: z.boolean(),
});
export const promotionInput = promotionFields
  .refine((v) => (v.percentOff === null) !== (v.amountOff === null), "Isi persen atau rupiah.")
  .refine((v) => v.endsOn === null || v.endsOn >= v.startsOn, "Tanggal selesai sebelum mulai.");
export type PromotionInput = z.output<typeof promotionInput>;

export const packageInput = z.object({
  name: z.string().trim().min(1, "Isi nama paket.").max(60),
  serviceId: z.uuid("Pilih layanan."),
  quantity: quantitySchema,
  price: z.int("Isi harga jual.").min(1, "Isi harga jual.").max(100_000_000),
  validDays: z.int("Isi masa berlaku.").min(1, "Isi masa berlaku.").max(1000),
  isActive: z.boolean(),
  showOnTracking: z.boolean(),
});
export type PackageInput = z.output<typeof packageInput>;

export const promotionStateSchema = z.enum(["running", "scheduled", "ended", "off"]);
export type PromotionState = z.infer<typeof promotionStateSchema>;

export const promotionSchema = promotionFields.extend({
  id: z.uuid(),
  state: promotionStateSchema,
});
export type Promotion = z.infer<typeof promotionSchema>;

export const packageSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  serviceId: z.uuid(),
  serviceName: z.string(),
  quantity: z.number(),
  price: z.int(),
  validDays: z.int(),
  isActive: z.boolean(),
  showOnTracking: z.boolean(),
  /** Compared with paying per kilo. Zero when it saves nothing. */
  saving: z.int(),
});
export type Package = z.infer<typeof packageSchema>;

export const promotionOverviewSchema = z.object({
  today: daySchema,
  promotions: z.array(promotionSchema),
  packages: z.array(packageSchema.extend({ activeCount: z.int() })),
});

/** A package one customer bought, with what is left of it. */
export const packagePurchaseSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  serviceName: z.string(),
  quantity: z.number(),
  remaining: z.number(),
  expiresAt: z.iso.datetime(),
  soldAt: z.iso.datetime(),
  /** The order that sold it. */
  orderId: z.uuid(),
  state: z.enum(["active", "empty", "expired"]),
  usages: z.array(
    z.object({
      orderId: z.uuid(),
      orderNumber: z.string(),
      quantity: z.number(),
      usedAt: z.iso.datetime(),
    }),
  ),
});
export type PackagePurchase = z.infer<typeof packagePurchaseSchema>;

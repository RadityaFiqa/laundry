import { z } from "zod";
import { packageSchema } from "@/modules/packages/contract";
import { type Day, isDay } from "@/shared/lib/dates";

export const daySchema = z.custom<Day>(isDay, "Tanggal belum benar.");

/** One order uses one of these, never two. */
export const benefitInput = z.object({
  kind: z.enum(["promotion", "voucher"]),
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

export const promotionStateSchema = z.enum(["running", "scheduled", "ended", "off"]);
export type PromotionState = z.infer<typeof promotionStateSchema>;

export const promotionSchema = promotionFields.extend({
  id: z.uuid(),
  state: promotionStateSchema,
});
export type Promotion = z.infer<typeof promotionSchema>;

export const promotionOverviewSchema = z.object({
  today: daySchema,
  promotions: z.array(promotionSchema),
  packages: z.array(packageSchema.extend({ activeCount: z.int() })),
});

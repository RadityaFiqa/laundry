import { z } from "zod";
import { normalizePhone } from "@/shared/lib/phone";

export const phoneSchema = z.string().transform((value, context) => {
  const phone = normalizePhone(value);
  if (phone) return phone;
  context.addIssue({ code: "custom", message: "Nomor kurang lengkap. Isi 10 sampai 13 angka." });
  return z.NEVER;
});

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)
    .nullable();

export const shopProfileInput = z.object({
  name: z.string().trim().min(1, "Isi nama toko.").max(40),
  address: optionalText(200),
  whatsapp: phoneSchema,
  openingHours: optionalText(80),
  shelves: z
    .array(z.string().trim().min(1).max(10))
    .min(1, "Isi minimal satu rak.")
    .max(40)
    .transform((list) => [...new Set(list)]),
});
export type ShopProfileInput = z.output<typeof shopProfileInput>;

export const shopMessagesInput = z.object({
  messageSaved: optionalText(700),
  messageReady: optionalText(700),
  messageCompleted: optionalText(700),
});
export type ShopMessagesInput = z.output<typeof shopMessagesInput>;

export const feedbackSettingsInput = z
  .object({
    feedbackVoucherEnabled: z.boolean(),
    feedbackVoucherAmount: z.int().min(1).max(10_000_000).nullable(),
    feedbackVoucherValidDays: z.int().min(1).max(365).nullable(),
    googleReviewUrl: z
      .url({ protocol: /^https$/, error: "Tautan harus diawali https://" })
      .max(500)
      .nullable(),
  })
  .refine(
    (v) =>
      !v.feedbackVoucherEnabled ||
      (v.feedbackVoucherAmount !== null && v.feedbackVoucherValidDays !== null),
    "Isi nilai diskon dan masa berlakunya.",
  );
export type FeedbackSettingsInput = z.output<typeof feedbackSettingsInput>;

export const shopSettingsSchema = z.object({
  name: z.string(),
  address: z.string().nullable(),
  whatsapp: z.string(),
  openingHours: z.string().nullable(),
  timeZone: z.string(),
  shelves: z.array(z.string()),
  messageSaved: z.string(),
  messageReady: z.string(),
  messageCompleted: z.string(),
  feedbackVoucherEnabled: z.boolean(),
  feedbackVoucherAmount: z.int().nullable(),
  feedbackVoucherValidDays: z.int().nullable(),
  googleReviewUrl: z.string().nullable(),
});
export type ShopSettings = z.infer<typeof shopSettingsSchema>;

/** Words a message may contain. They are replaced when the message is opened. */
export const MESSAGE_PLACEHOLDERS = [
  "{nama}",
  "{toko}",
  "{nota}",
  "{total}",
  "{bayar}",
  "{siap}",
  "{tautan}",
  "{promo}",
] as const;

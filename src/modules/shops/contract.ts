import { z } from "zod";
import { shopDetailsSchema } from "@/modules/identity/contract";
import { phoneSchema } from "@/shared/lib/phone-schema";

export const createShopInput = shopDetailsSchema.extend({
  address: z
    .string()
    .trim()
    .max(200)
    .transform((value) => value || null)
    .nullable(),
});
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

export const timeZoneSchema = z.enum(["Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura"]);
export type TimeZone = z.infer<typeof timeZoneSchema>;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)
    .nullable();

export const shopProfileInput = z.object({
  name: z.string().trim().min(1, "Isi nama cabang.").max(80),
  address: optionalText(200),
  whatsapp: phoneSchema,
  timeZone: timeZoneSchema,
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

const days = (max: number) => z.int("Isi jumlah hari.").min(1, "Isi jumlah hari.").max(max);

export const reminderSettingsInput = z
  .object({
    inactiveAfterDays: days(1000),
    reminderCooldownDays: days(365),
    reminderVoucherEnabled: z.boolean(),
    reminderVoucherAmount: z.int().min(1).max(10_000_000).nullable(),
    reminderVoucherValidDays: z.int().min(1).max(365).nullable(),
    reminderMessage: optionalText(700),
  })
  .refine(
    (v) =>
      !v.reminderVoucherEnabled ||
      (v.reminderVoucherAmount !== null && v.reminderVoucherValidDays !== null),
    "Isi nilai diskon dan masa berlakunya.",
  );
export type ReminderSettingsInput = z.output<typeof reminderSettingsInput>;

export const shopSettingsSchema = z.object({
  name: z.string(),
  /** What customers read: "Bersih Jaya Pusat". */
  publicName: z.string(),
  address: z.string().nullable(),
  whatsapp: z.string(),
  openingHours: openingHoursSchema,
  timeZone: z.string(),
  shelves: z.array(z.string()),
  messageSaved: z.string(),
  messageReady: z.string(),
  messageCompleted: z.string(),
  feedbackVoucherEnabled: z.boolean(),
  feedbackVoucherAmount: z.int().nullable(),
  feedbackVoucherValidDays: z.int().nullable(),
  googleReviewUrl: z.string().nullable(),
  /** From this many days without a visit, someone counts as away. */
  inactiveAfterDays: z.int(),
  /** Days before the same customer may be reminded again. */
  reminderCooldownDays: z.int(),
  reminderMessage: z.string(),
  reminderVoucherEnabled: z.boolean(),
  reminderVoucherAmount: z.int().nullable(),
  reminderVoucherValidDays: z.int().nullable(),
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

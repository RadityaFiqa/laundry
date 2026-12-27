import { z } from "zod";
import { packagePurchaseSchema } from "@/modules/promotions/contract";
import { phoneSchema } from "@/modules/shop/contract";

export const createCustomerInput = z.object({
  name: z.string().trim().min(1, "Isi nama pelanggan.").max(80),
  whatsapp: phoneSchema,
});
export type CreateCustomerInput = z.output<typeof createCustomerInput>;

export const customerSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  whatsapp: z.string(),
});
export type Customer = z.infer<typeof customerSchema>;

export const customerMatchesSchema = z.array(customerSchema.extend({ orderCount: z.int() }));

export const updateCustomerInput = createCustomerInput.extend({ id: z.uuid() });
export type UpdateCustomerInput = z.output<typeof updateCustomerInput>;

/** From this many days without laundry, a customer may be reminded. */
export const LAPSED_DAYS = 30;
export const customerFilterSchema = z.enum(["all", "package", "lapsed"]);
export type CustomerFilter = z.infer<typeof customerFilterSchema>;

const activity = z.object({
  /** Days since the last laundry came in, or null when there never was any. */
  daysAway: z.int().nullable(),
  remindedAt: z.iso.datetime().nullable(),
});

export const listCustomersInput = z.object({
  query: z.string().trim().max(80),
  /** `package`: kilos left on a prepaid package. `lapsed`: no laundry for a while, and none here now. */
  show: customerFilterSchema,
  /** Only used with `lapsed`. */
  lapsedDays: z.int().min(LAPSED_DAYS).max(365),
});
export type ListCustomersInput = z.output<typeof listCustomersInput>;

export const customerListSchema = z.object({
  timeZone: z.string(),
  items: z.array(
    customerSchema.extend({
      ...activity.shape,
      orderCount: z.int(),
      /** Kilos left on packages that still count, or null without one. */
      quota: z.object({ remaining: z.number(), expiresAt: z.iso.datetime() }).nullable(),
    }),
  ),
  /** More customers match than are listed. */
  hasMore: z.boolean(),
});

export const customerDetailSchema = customerSchema.extend({
  ...activity.shape,
  timeZone: z.string(),
  canRemind: z.boolean(),
  packages: z.array(packagePurchaseSchema),
});

export const reminderSchema = customerSchema.extend({
  ...activity.shape,
  timeZone: z.string(),
  /** The first one is a plain reminder, the others add one offer. */
  options: z.array(
    z.object({ id: z.string(), label: z.string(), detail: z.string(), message: z.string() }),
  ),
});

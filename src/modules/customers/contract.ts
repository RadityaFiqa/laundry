import { z } from "zod";
import { orderStatusSchema } from "@/modules/orders/contract";
import { packagePurchaseSchema } from "@/modules/promotions/contract";
import { phoneSchema } from "@/shared/lib/phone-schema";

const notes = z
  .string()
  .trim()
  .max(200)
  .transform((value) => value || null)
  .nullable();

export const createCustomerInput = z.object({
  name: z.string().trim().min(1, "Isi nama pelanggan.").max(80),
  whatsapp: phoneSchema,
  notes: notes.default(null),
});
export type CreateCustomerInput = z.output<typeof createCustomerInput>;

export const customerSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  whatsapp: z.string(),
});
export type Customer = z.infer<typeof customerSchema>;

export const customerMatchesSchema = z.array(customerSchema.extend({ orderCount: z.int() }));

export const updateCustomerInput = createCustomerInput.extend({
  id: z.uuid(),
  notes,
  /** Off once someone asks not to be reminded. Messages about their own orders still go out. */
  acceptsReminders: z.boolean(),
});
export type UpdateCustomerInput = z.output<typeof updateCustomerInput>;

/** The three lists of the customers screen. */
export const customerTabSchema = z.enum(["all", "package", "away"]);
export type CustomerTab = z.infer<typeof customerTabSchema>;

const activity = z.object({
  /** Cancelled orders are no visit. */
  orderCount: z.int(),
  lastVisitOn: z.iso.date().nullable(),
});

export const listCustomersInput = z.object({
  query: z.string().trim().max(80),
  /** Where the next part of the list starts. */
  cursor: z.int().min(0).default(0),
});
export type ListCustomersInput = z.output<typeof listCustomersInput>;

export const customerListSchema = z.object({
  today: z.iso.date(),
  /** Everyone who matches, also those that are not loaded yet. */
  total: z.int(),
  items: z.array(
    customerSchema.extend({
      ...activity.shape,
      /** Kilos left on packages that still count, or null without one. */
      quota: z.number().nullable(),
      /** Days since the last visit, once that is longer than the branch finds normal. */
      awayDays: z.int().nullable(),
    }),
  ),
  nextCursor: z.int().nullable(),
});

const recentOrderSchema = z.object({
  id: z.uuid(),
  number: z.string(),
  status: orderStatusSchema,
  items: z.array(
    z.object({
      name: z.string(),
      unit: z.enum(["kg", "piece", "pair", "package"]),
      quantity: z.number(),
    }),
  ),
  /** Kilos paid with a package. */
  packageKilos: z.number(),
  total: z.int(),
});
export type RecentOrder = z.infer<typeof recentOrderSchema>;

export const customerDetailSchema = customerSchema.extend({
  ...activity.shape,
  timeZone: z.string(),
  notes: z.string().nullable(),
  acceptsReminders: z.boolean(),
  since: z.iso.date(),
  /** Everything this customer paid. */
  totalPaid: z.int(),
  packages: z.array(packagePurchaseSchema),
  recentOrders: z.array(recentOrderSchema),
});

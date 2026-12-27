import { z } from "zod";
import { customerSchema } from "@/modules/customers/contract";

/** A shop that sends more looks like spam to WhatsApp, which then blocks the number. */
export const DAILY_LIMIT = 20;

export const awayListInput = z.object({
  /** Longer than this without a visit. Null follows the setting of the branch. */
  days: z.int().min(1).max(1000).nullable(),
  cursor: z.int().min(0).default(0),
});
export type AwayListInput = z.output<typeof awayListInput>;

const visits = z.object({
  orderCount: z.int(),
  lastVisitOn: z.iso.date(),
  awayDays: z.int(),
});

export const awayListSchema = z.object({
  today: z.iso.date(),
  days: z.int(),
  /** The periods to choose from. */
  choices: z.array(z.int()),
  total: z.int(),
  /** How many more may be reminded today. */
  leftToday: z.int(),
  items: z.array(
    customerSchema.extend({
      ...visits.shape,
      /** Set while it is too early to remind this customer again. */
      waiting: z.object({ remindedOn: z.iso.date(), until: z.iso.date() }).nullable(),
    }),
  ),
  nextCursor: z.int().nullable(),
});
export type AwayCustomer = z.infer<typeof awayListSchema>["items"][number];

export const reminderPreviewSchema = z.object({
  customer: customerSchema,
  ...visits.shape,
  /** The service they order most. */
  usualService: z.string().nullable(),
  /** What the discount would be, or null when the branch gives none. */
  discount: z.int().nullable(),
  messages: z.object({ plain: z.string(), discount: z.string().nullable() }),
});

export const recordReminderInput = z.object({
  /** Made on the phone. The same tap twice is one reminder and one discount. */
  id: z.uuid(),
  customerId: z.uuid(),
  withDiscount: z.boolean(),
  /** The text when the cashier changed it, otherwise null. Never stored. */
  text: z.string().trim().max(1000).nullable(),
});
export type RecordReminderInput = z.output<typeof recordReminderInput>;

/** Ready to open in WhatsApp. The cashier presses send. */
export const recordedReminderSchema = z.object({ whatsapp: z.string(), message: z.string() });

export const reminderResultsSchema = z.object({
  reminded: z.int(),
  returned: z.int(),
  income: z.int(),
});

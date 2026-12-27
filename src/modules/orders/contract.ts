import { z } from "zod";
import { packagePlanSchema, quantitySchema } from "@/modules/packages/contract";
import { paymentInput, paymentSchema, reasonSchema } from "@/modules/payments/contract";
import { benefitInput, benefitOptionSchema, daySchema } from "@/modules/promotions/contract";

/** Shapes shared by the API and the screens. This file must stay free of server code. */
export const orderStatusSchema = z.enum([
  "received",
  "washing",
  "drying",
  "ironing",
  "packing",
  "ready",
  "completed",
]);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

// --- Making an order

const itemInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("service"), id: z.uuid(), quantity: quantitySchema }),
  z.object({ kind: z.literal("package"), id: z.uuid(), quantity: z.int().min(1).max(20) }),
]);
export type OrderItemInput = z.output<typeof itemInput>;

export const quoteInput = z.object({
  customerId: z.uuid(),
  items: z
    .array(itemInput)
    .min(1, "Pilih layanan dulu.")
    .max(40)
    .refine(
      (list) => new Set(list.map((i) => i.id)).size === list.length,
      "Layanan tercatat dua kali.",
    ),
  benefit: benefitInput.nullable(),
  /** Off when the customer wants to keep their kilos for later. */
  usePackages: z.boolean().default(true),
});
export type QuoteInput = z.output<typeof quoteInput>;

export const createOrderInput = quoteInput.extend({
  /** Made on the phone. Sending the same order twice returns the first one. */
  id: z.uuid(),
  /** Null follows the service that takes longest. */
  dueOn: daySchema.nullable(),
  bagCount: z.int().min(1).max(50),
  notes: z
    .string()
    .trim()
    .max(200)
    .transform((value) => value || null)
    .nullable(),
  payment: paymentInput.nullable(),
  /** Only compared with the server's own total, never stored. */
  expectedTotal: z.int(),
  /** The kilos the cashier saw before saving. Refused when they changed meanwhile. */
  expectedQuota: z.number(),
});
export type CreateOrderInput = z.output<typeof createOrderInput>;

export const orderItemSchema = z.object({
  name: z.string(),
  unit: z.enum(["kg", "piece", "pair", "package"]),
  quantity: z.number(),
  unitPrice: z.int(),
  subtotal: z.int(),
});
export type OrderItem = z.infer<typeof orderItemSchema>;

export const quoteSchema = z.object({
  timeZone: z.string(),
  items: z.array(orderItemSchema),
  subtotal: z.int(),
  /** One for every service on this order that has a package. */
  packages: z.array(packagePlanSchema),
  /** Kilos counted on, sent back when saving. */
  quota: z.number(),
  packageCovered: z.int(),
  /** The one discount on what is left to pay. */
  benefit: z.object({ label: z.string(), amount: z.int() }).nullable(),
  total: z.int(),
  today: daySchema,
  suggestedDueOn: daySchema,
  /** Per weekday, Monday first: when laundry is ready ("17:00"), or null on a closed day. */
  readyTimes: z.array(z.string().nullable()).length(7),
  longestDays: z.int(),
  /** False when the order only sells packages. */
  hasLaundry: z.boolean(),
  sellsPackage: z.boolean(),
  options: z.array(benefitOptionSchema),
});
export type Quote = z.infer<typeof quoteSchema>;

// --- Reading orders

export const orderCardSchema = z.object({
  id: z.uuid(),
  number: z.string(),
  customerName: z.string(),
  status: orderStatusSchema,
  dueAt: z.iso.datetime(),
  readySince: z.iso.datetime().nullable(),
  holdReason: z.string().nullable(),
  shelf: z.string().nullable(),
  cancelled: z.boolean(),
  /** For example "3 kg, 2 potong". */
  quantityText: z.string(),
  kilos: z.number(),
  total: z.int(),
  paid: z.int(),
  balanceDue: z.int(),
});
export type OrderCard = z.infer<typeof orderCardSchema>;

export const orderBoardSchema = z.object({
  timeZone: z.string(),
  orders: z.array(orderCardSchema),
});
export type OrderBoard = z.infer<typeof orderBoardSchema>;

export const orderDetailSchema = orderCardSchema.extend({
  timeZone: z.string(),
  customer: z.object({ name: z.string(), whatsapp: z.string() }),
  receivedAt: z.iso.datetime(),
  completedAt: z.iso.datetime().nullable(),
  bagCount: z.int(),
  notes: z.string().nullable(),
  cancellation: z
    .object({ at: z.iso.datetime(), by: z.string().nullable(), reason: z.string() })
    .nullable(),
  hasLaundry: z.boolean(),
  items: z.array(orderItemSchema),
  subtotal: z.int(),
  /** Kilos paid with a package. */
  packageUse: z.object({ label: z.string(), kilos: z.number(), amount: z.int() }).nullable(),
  /** The discount, with the amount it took off. */
  benefit: z.object({ label: z.string(), amount: z.int() }).nullable(),
  payments: z.array(paymentSchema),
  events: z.array(
    z.object({ status: orderStatusSchema, occurredAt: z.iso.datetime(), by: z.string() }),
  ),
  trackingUrl: z.url(),
  /** Ready to open in WhatsApp. The cashier presses send. */
  messages: z.object({ saved: z.string(), ready: z.string(), completed: z.string() }),
  shop: z.object({ name: z.string(), whatsapp: z.string() }),
});
export type OrderDetail = z.infer<typeof orderDetailSchema>;

export const shelfListSchema = z.array(z.object({ name: z.string(), orderCount: z.int() }));

// --- Changing orders

const shelfInput = z.string().trim().min(1, "Isi rak dulu.").max(10);

export const changeStatusInput = z.object({
  /** What the phone believed the status was. A mismatch means someone else moved it first. */
  from: orderStatusSchema,
  to: orderStatusSchema,
  shelf: shelfInput.optional(),
});
export type ChangeStatusInput = z.infer<typeof changeStatusInput>;

export const changeStatusesInput = changeStatusInput.extend({
  ids: z.array(z.uuid()).min(1, "Pilih pesanan dulu.").max(100),
});
export type ChangeStatusesInput = z.infer<typeof changeStatusesInput>;

export const changeStatusesResult = z.object({
  moved: z.int(),
  failed: z.array(z.object({ id: z.uuid(), number: z.string(), message: z.string() })),
});

export const holdInput = z.object({ id: z.uuid(), reason: reasonSchema });
export const cancelInput = holdInput;

export const handoverInput = z.object({
  id: z.uuid(),
  /** Null when nothing is left to pay. */
  payment: paymentInput.nullable(),
});
export type HandoverInput = z.infer<typeof handoverInput>;

export const shopWorkloadSchema = z.array(
  z.object({ code: z.string(), name: z.string(), running: z.int(), late: z.int() }),
);

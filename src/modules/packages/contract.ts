import { z } from "zod";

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

// --- What the shop sells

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

/** On sale today, with the last day it would be valid. */
export const packageForSaleSchema = packageSchema.extend({ validUntil: z.iso.date() });
export type PackageForSale = z.infer<typeof packageForSaleSchema>;

// --- What customers own

export const packageStateSchema = z.enum(["active", "empty", "expired"]);

/** A package one customer bought. What is left is always worked out, never stored. */
export const ownedPackageSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  serviceId: z.uuid(),
  serviceName: z.string(),
  quantity: z.number(),
  remaining: z.number(),
  expiresOn: z.iso.date(),
  state: packageStateSchema,
});
export type OwnedPackage = z.infer<typeof ownedPackageSchema>;

export const packageHoldersSchema = z.object({
  activeCount: z.int(),
  remaining: z.number(),
  /** Nearly empty or nearly expired ones first. */
  items: z.array(
    ownedPackageSchema.extend({
      customerId: z.uuid(),
      customerName: z.string(),
      isLow: z.boolean(),
      /** Days until it expires, when that is soon. Otherwise null. */
      endsInDays: z.int().nullable(),
    }),
  ),
});
export type PackageHolder = z.infer<typeof packageHoldersSchema>["items"][number];

const orderRef = z.object({ orderId: z.uuid(), orderNumber: z.string(), day: z.iso.date() });
export const packageDetailSchema = ownedPackageSchema.extend({
  customer: z.object({ id: z.uuid(), name: z.string(), whatsapp: z.string().nullable() }),
  sale: orderRef.extend({ price: z.int() }),
  usages: z.array(orderRef.extend({ quantity: z.number() })),
  /** Ready to open in WhatsApp. The cashier presses send. */
  message: z.string(),
});

// --- Paying an order with kilos

/** How the packages for one service cover its weight on this order. */
export const packagePlanSchema = z.object({
  serviceId: z.uuid(),
  serviceName: z.string(),
  /** "Paket 20 kilo", or "2 paket". */
  label: z.string(),
  /** The first of them to expire. */
  expiresOn: z.iso.date(),
  /** Kilos left before this order. */
  before: z.number(),
  /** Kilos bought on this same order. */
  bought: z.number(),
  used: z.number(),
  covered: z.int(),
  after: z.number(),
  /** What the kilos bought earlier cannot cover, with the ways to pay for it. */
  shortage: z
    .object({
      kilos: z.number(),
      amount: z.int(),
      offers: z.array(
        z.object({ id: z.uuid(), name: z.string(), price: z.int(), after: z.number() }),
      ),
    })
    .nullable(),
});
export type PackagePlan = z.infer<typeof packagePlanSchema>;

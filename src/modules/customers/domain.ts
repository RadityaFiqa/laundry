import { type Day, dayOf, daysBetween } from "@/shared/lib/dates";
import { formatLongDate, formatQuantity, formatRupiah } from "@/shared/lib/format";
import { LAPSED_DAYS } from "./contract";

const DAY_MS = 86_400_000;
export const lapsedSince = (now: Date, days: number) => new Date(now.getTime() - days * DAY_MS);

export const daysAway = (lastWashAt: Date | null, now: Date, timeZone: string) =>
  lastWashAt ? Math.max(0, daysBetween(dayOf(lastWashAt, timeZone), dayOf(now, timeZone))) : null;

/** The same rule as the list: away long enough, and no laundry in the shop right now. */
export const canRemind = (
  customer: { lastWashAt: Date | null; createdAt: Date; isHere: boolean | null },
  now: Date,
) =>
  !customer.isHere && (customer.lastWashAt ?? customer.createdAt) <= lapsedSince(now, LAPSED_DAYS);

export type ReminderFacts = {
  name: string;
  shopName: string;
  openingHours: string | null;
  hasWashed: boolean;
  packages: { remaining: number; expiresOn: Day }[];
  voucher: { amount: number; expiresOn: Day } | null;
};

export function reminderMessage(facts: ReminderFacts, offer: string | null) {
  const { packages, voucher } = facts;
  return [
    `Halo ${facts.name}, ${facts.hasWashed ? `sudah lama Anda tidak mencuci di ${facts.shopName}.` : `kami dari ${facts.shopName}.`}`,
    ...packages.map(
      (item) =>
        `Paket Anda masih tersisa ${formatQuantity(item.remaining, "kg")}, berlaku sampai ${formatLongDate(item.expiresOn)}.`,
    ),
    voucher &&
      `Anda masih punya diskon ${formatRupiah(voucher.amount)}, berlaku sampai ${formatLongDate(voucher.expiresOn)}.`,
    offer,
    `Kami tunggu kedatangan Anda.${facts.openingHours ? ` Toko buka ${facts.openingHours.replace(/^./, (c) => c.toLowerCase())}.` : ""}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function promotionOffer(offer: {
  name: string;
  reward: string;
  serviceName: string | null;
  minSubtotal: number;
  endsOn: Day | null;
}) {
  const terms = [
    offer.serviceName && `untuk ${offer.serviceName.toLowerCase()}`,
    offer.minSubtotal > 0 && `minimal ${formatRupiah(offer.minSubtotal)}`,
    offer.endsOn && `sampai ${formatLongDate(offer.endsOn)}`,
  ].filter(Boolean);
  return `Ada promo ${offer.name}: diskon ${offer.reward}${terms.length > 0 ? ` ${terms.join(", ")}` : ""}. Sebutkan promo ini kepada kasir.`;
}

export const packageOffer = (offer: {
  name: string;
  serviceName: string;
  quantity: number;
  price: number;
  saving: number;
  validDays: number;
}) =>
  `Ada ${offer.name}: ${formatQuantity(offer.quantity, "kg")} ${offer.serviceName.toLowerCase()} seharga ${formatRupiah(offer.price)}${offer.saving > 0 ? `, hemat ${formatRupiah(offer.saving)}` : ""}, berlaku ${offer.validDays} hari.`;

import { type Day, daysBetween } from "@/shared/lib/dates";
import { lineTotal, type Unit } from "@/shared/lib/format";

/** Pure rules for paying an order with prepaid kilos. */
export type AvailablePackage = { id: string; remainingKg: number; expiresAt: Date };
export type PackageUsage = { customerPackageId: string; quantityKg: number; coveredAmount: number };

/** Weights have one decimal, so whole tenths avoid rounding surprises. */
const toTenths = (kg: number) => Math.round(kg * 10);

/**
 * Takes kilos from the package that expires first. Whatever the packages cannot cover
 * stays in `uncoveredKg` and is charged at the normal price.
 */
export function coverWithPackages(input: {
  weightKg: number;
  pricePerKg: number;
  packages: AvailablePackage[];
  now: Date;
}) {
  const usable = input.packages
    .filter((p) => p.expiresAt > input.now && toTenths(p.remainingKg) > 0)
    .sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime());
  const total = toTenths(input.weightKg);
  const priceOf = (tenths: number) => Math.round((input.pricePerKg * tenths) / 10);

  const usages: PackageUsage[] = [];
  let used = 0;
  for (const p of usable) {
    const take = Math.min(total - used, toTenths(p.remainingKg));
    if (take <= 0) break;
    // The difference of running totals, so the parts always add up to the line's price.
    const coveredAmount = priceOf(used + take) - priceOf(used);
    usages.push({ customerPackageId: p.id, quantityKg: take / 10, coveredAmount });
    used += take;
  }
  return {
    usages,
    uncoveredKg: (total - used) / 10,
    uncoveredAmount: priceOf(total) - priceOf(used),
  };
}

export type OwnedKilos = AvailablePackage & {
  serviceId: string;
  name: string;
  /** Sold on this same order. */
  isNew: boolean;
};
type WeighedLine = {
  serviceId: string | null;
  name: string;
  unit: Unit;
  unitPrice: number;
  quantity: number;
  subtotal: number;
};

const kilos = (packages: AvailablePackage[]) =>
  packages.reduce((sum, p) => sum + toTenths(p.remainingKg), 0) / 10;
const round = (kg: number) => toTenths(kg) / 10;

/**
 * Every weighed service first takes kilos from its own packages, also from one sold on this order.
 * When the cashier switched packages off, it only tells what is there.
 */
export function planPackages(input: {
  lines: WeighedLine[];
  packages: OwnedKilos[];
  now: Date;
  enabled: boolean;
}) {
  const plans = input.lines.flatMap((line) => {
    const usable = input.packages
      .filter(
        (p) =>
          p.serviceId === line.serviceId && p.expiresAt > input.now && toTenths(p.remainingKg) > 0,
      )
      .sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime());
    const [first] = usable;
    if (line.unit !== "kg" || !line.serviceId || !first) return [];
    const cover = (packages: AvailablePackage[]) =>
      coverWithPackages({
        weightKg: line.quantity,
        pricePerKg: line.unitPrice,
        packages,
        now: input.now,
      });
    const earlier = usable.filter((p) => !p.isNew);
    const shown = earlier.length > 0 ? earlier : usable;
    const { usages, uncoveredKg, uncoveredAmount } = cover(input.enabled ? usable : []);
    const without = cover(earlier);
    const before = kilos(earlier);
    const bought = kilos(usable.filter((p) => p.isNew));
    const used = round(line.quantity - uncoveredKg);
    return [
      {
        serviceId: line.serviceId,
        serviceName: line.name,
        label: shown.length === 1 ? (shown[0]?.name ?? "") : `${shown.length} paket`,
        expiresAt: (shown[0] ?? first).expiresAt,
        before,
        bought,
        used,
        covered: line.subtotal - uncoveredAmount,
        after: round(before + bought - used),
        usages,
        shortage:
          input.enabled && earlier.length > 0 && without.uncoveredKg > 0
            ? { kilos: without.uncoveredKg, amount: without.uncoveredAmount }
            : null,
      },
    ];
  });
  const covered = new Map(plans.map((plan) => [plan.serviceId, plan.covered]));
  return {
    plans,
    covered: plans.reduce((sum, plan) => sum + plan.covered, 0),
    /** Kilos the cashier counted on. When they changed meanwhile, the order is checked again. */
    quota: input.enabled ? round(plans.reduce((sum, plan) => sum + plan.before, 0)) : 0,
    /** What is left to pay per line. Discounts only take from this. */
    unpaid: <T extends WeighedLine>(lines: T[]) =>
      lines.map((line) => ({
        ...line,
        subtotal: line.subtotal - (covered.get(line.serviceId ?? "") ?? 0),
      })),
  };
}
export type PackagesPlan = ReturnType<typeof planPackages>;

const LOW_SHARE = 0.1;
const SOON_DAYS = 7;

/** Which packages the shop should talk to the customer about. */
export function packageWarnings(
  owned: { remaining: number; quantity: number; expiresOn: Day },
  today: Day,
) {
  const days = daysBetween(today, owned.expiresOn);
  return {
    isLow: toTenths(owned.remaining) <= toTenths(owned.quantity) * LOW_SHARE,
    endsInDays: days <= SOON_DAYS ? days : null,
  };
}

export const packageState = (remaining: number, expiresAt: Date, now: Date) =>
  remaining <= 0 ? "empty" : expiresAt <= now ? "expired" : "active";

/** Compared with paying per kilo. Zero when it saves nothing. */
export const packageSaving = (servicePrice: number, quantity: number, price: number) =>
  Math.max(0, lineTotal(servicePrice, quantity) - price);

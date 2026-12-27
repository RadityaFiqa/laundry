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

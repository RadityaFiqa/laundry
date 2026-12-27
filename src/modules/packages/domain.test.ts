import { expect, it } from "vitest";
import { coverWithPackages, packageWarnings, planPackages } from "./domain";

const now = new Date("2026-12-27T09:00:00Z");
const pack = (id: string, remainingKg: number, expiresAt: string) => ({
  id,
  remainingKg,
  expiresAt: new Date(expiresAt),
});
const february = pack("february", 9.1, "2027-02-03");

it("covers the whole weight when the quota is enough", () => {
  expect(coverWithPackages({ weightKg: 3.2, pricePerKg: 8000, packages: [february], now })).toEqual(
    {
      usages: [{ customerPackageId: "february", quantityKg: 3.2, coveredAmount: 25_600 }],
      uncoveredKg: 0,
      uncoveredAmount: 0,
    },
  );
});

it("charges the shortage at the normal price", () => {
  const result = coverWithPackages({ weightKg: 10.5, pricePerKg: 8000, packages: [february], now });
  expect(result).toMatchObject({ uncoveredKg: 1.4, uncoveredAmount: 11_200 });
  expect(result.usages[0]?.coveredAmount).toBe(72_800);
});

it("uses the package that expires first, and skips expired or empty ones", () => {
  const packages = [
    february,
    pack("empty", 0, "2027-01-01"),
    pack("expired", 20, "2026-12-20"),
    pack("january", 2, "2027-01-09"),
  ];
  const { usages } = coverWithPackages({ weightKg: 3.2, pricePerKg: 8000, packages, now });
  expect(usages.map((u) => [u.customerPackageId, u.quantityKg])).toEqual([
    ["january", 2],
    ["february", 1.2],
  ]);
});

it("never loses a rupiah when a price does not divide evenly", () => {
  const packages = [pack("a", 1.1, "2027-01-01"), pack("b", 1.1, "2027-01-02")];
  const { usages, uncoveredAmount } = coverWithPackages({
    weightKg: 3.3,
    pricePerKg: 7333,
    packages,
    now,
  });
  const covered = usages.reduce((sum, u) => sum + u.coveredAmount, 0);
  expect(covered + uncoveredAmount).toBe(Math.round(7333 * 3.3));
});

const wash = {
  serviceId: "wash",
  name: "Cuci setrika",
  unit: "kg" as const,
  unitPrice: 8000,
  quantity: 10.5,
  subtotal: 84_000,
};
const shirts = {
  ...wash,
  serviceId: "shirt",
  unit: "piece" as const,
  quantity: 2,
  subtotal: 20_000,
};
const owned = { ...february, serviceId: "wash", name: "Paket 20 kilo", isNew: false };
const bought = {
  ...pack("new", 20, "2027-03-27"),
  serviceId: "wash",
  name: "Paket 20 kilo",
  isNew: true,
};
const plan = (packages: (typeof owned)[], enabled = true) =>
  planPackages({ lines: [wash, shirts], packages, now, enabled });

it("leaves other services and the shortage to be paid", () => {
  const { plans, covered, quota, unpaid } = plan([owned]);
  expect(plans).toMatchObject([
    { before: 9.1, used: 9.1, after: 0, shortage: { kilos: 1.4, amount: 11_200 } },
  ]);
  expect({ covered, quota }).toEqual({ covered: 72_800, quota: 9.1 });
  expect(unpaid([wash, shirts]).map((line) => line.subtotal)).toEqual([11_200, 20_000]);
});

it("uses a package that is sold on the same order after the earlier one", () => {
  expect(plan([bought, owned]).plans).toMatchObject([
    { label: "Paket 20 kilo", before: 9.1, bought: 20, used: 10.5, after: 18.6 },
  ]);
  // The first package someone buys counts at once.
  expect(plan([bought]).plans).toMatchObject([
    { before: 0, used: 10.5, after: 9.5, shortage: null },
  ]);
});

it("leaves the packages alone when switched off, or for another service", () => {
  expect(plan([owned], false)).toMatchObject({
    covered: 0,
    quota: 0,
    plans: [{ before: 9.1, used: 0, after: 9.1, shortage: null }],
  });
  expect(plan([{ ...owned, serviceId: "dry" }]).plans).toEqual([]);
});

it("warns at a tenth of the kilos and a week before the end", () => {
  const warn = (remaining: number, expiresOn: string) =>
    packageWarnings({ remaining, quantity: 20, expiresOn }, "2026-12-27");
  expect(warn(2, "2027-02-03")).toEqual({ isLow: true, endsInDays: null });
  expect(warn(2.1, "2027-01-03")).toEqual({ isLow: false, endsInDays: 7 });
  expect(warn(12, "2027-01-04")).toEqual({ isLow: false, endsInDays: null });
});

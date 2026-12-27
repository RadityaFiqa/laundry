import { expect, it } from "vitest";
import { coverWithPackages } from "./domain";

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

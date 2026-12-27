import { describe, expect, it } from "vitest";
import { incomeByService, seriesOf, splitAmount } from "./domain";

describe("reports", () => {
  it("cuts a month into weeks that start on its first day", () => {
    const { step, buckets } = seriesOf(
      [
        { day: "2026-12-07", amount: 1 },
        { day: "2026-12-08", amount: 2 },
        { day: "2026-12-27", amount: 4 },
      ],
      "2026-12-01",
      "2026-12-27",
    );
    expect(step).toBe("week");
    expect(buckets.map((b) => [b.from.slice(8), b.to.slice(8), b.amount])).toEqual([
      ["01", "07", 1],
      ["08", "14", 2],
      ["15", "21", 0],
      ["22", "27", 4],
    ]);
  });

  it("uses days for a short period and calendar months for a long one", () => {
    expect(seriesOf([], "2026-12-21", "2026-12-27").buckets).toHaveLength(7);
    expect(seriesOf([], "2026-11-15", "2027-02-03").buckets.map((b) => [b.from, b.to])).toEqual([
      ["2026-11-15", "2026-11-30"],
      ["2026-12-01", "2026-12-31"],
      ["2027-01-01", "2027-01-31"],
      ["2027-02-01", "2027-02-03"],
    ]);
  });

  it("splits money without losing a rupiah", () => {
    for (const amount of [1, 100, 40_001, 99_999])
      expect(splitAmount(amount, [3, 3, 3, 0, 7]).reduce((a, b) => a + b)).toBe(amount);
    expect(splitAmount(100, [1, 1, 1])).toEqual([33, 34, 33]);
    expect(splitAmount(100, [0, 5])).toEqual([0, 100]);
  });

  it("gives covered laundry no income and groups what is counted per piece", () => {
    const line = (name: string, unit: "kg" | "piece" | "pair", payable: number) => ({
      orderId: "a",
      name,
      unit,
      payable,
    });
    expect(
      incomeByService(new Map([["a", 45_000]]), [
        line("Cuci setrika", "kg", 0),
        line("Kemeja", "piece", 10_000),
        line("Sepatu", "pair", 35_000),
      ]),
    ).toEqual([{ kind: "piece", name: null, amount: 45_000 }]);
  });
});

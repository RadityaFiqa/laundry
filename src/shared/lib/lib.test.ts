import { describe, expect, it } from "vitest";
import { addDays, dayOf, daysBetween, instantAt, isDay } from "./dates";
import { formatDateTime, formatRange, formatRupiah, lineTotal } from "./format";
import { formatOrderNumber, parseOrderNumber } from "./order-number";
import { formatPhone, normalizePhone, whatsappUrl } from "./phone";

describe("dates", () => {
  it("places a shop time on the right instant", () => {
    expect(instantAt("2026-12-27", "00:00", "Asia/Jakarta").toISOString()).toBe(
      "2026-12-26T17:00:00.000Z",
    );
    expect(dayOf(new Date("2026-12-26T17:00:00Z"), "Asia/Jakarta")).toBe("2026-12-27");
    expect(dayOf(new Date("2026-12-26T16:59:59Z"), "Asia/Jakarta")).toBe("2026-12-26");
  });
  it("counts across months and years", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
    expect([isDay("2026-02-30"), isDay("2026-02-28"), isDay("x")]).toEqual([false, true, false]);
  });
});

it("formats money, dates, and ranges the Indonesian way", () => {
  expect(formatRupiah(75_600)).toBe("Rp75.600");
  expect(formatRupiah(-5000)).toBe("-Rp5.000");
  expect(formatDateTime("2026-12-29T10:00:00Z", "Asia/Jakarta")).toBe("Sel 29 Des, 17.00");
  expect(formatRange("2026-12-01", "2026-12-27")).toBe("1 - 27 Desember 2026");
  expect(formatRange("2026-11-28", "2026-12-04")).toBe("28 November - 4 Desember 2026");
});

it("multiplies weight without rounding errors", () => {
  expect(lineTotal(8000, 3.2)).toBe(25_600);
  expect(lineTotal(7550, 0.7)).toBe(5285);
});

it("reads order numbers the way people type them", () => {
  expect(formatOrderNumber("2026-12-27", 18)).toBe("2712-018");
  for (const text of ["2712-018", "2712018", " 2712 18 "])
    expect(parseOrderNumber(text)).toEqual({ day: "27", month: "12", dailyNumber: 18 });
  expect(parseOrderNumber("andi")).toBeNull();
});

it.each([
  ["0812-0000-0018", "6281200000018"],
  ["+62 812 0000 0018", "6281200000018"],
  ["62 0812 0000 0018", "6281200000018"],
  ["812 0000 0018", "6281200000018"],
  ["0812", null],
  ["021 555 1234", null],
])("normalizes the phone number %s", (input, expected) =>
  expect(normalizePhone(input)).toBe(expected),
);

it("builds WhatsApp links", () => {
  expect(formatPhone("6281200000018")).toBe("0812-0000-0018");
  expect(whatsappUrl("6281200000018", "Halo & apa kabar")).toBe(
    "https://wa.me/6281200000018?text=Halo%20%26%20apa%20kabar",
  );
});

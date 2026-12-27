import { expect, it } from "vitest";
import { assertCanRemind, periodChoices, reminderText, waitingFor } from "./domain";

it("waits the full cooldown", () => {
  expect(waitingFor("2026-12-12", 30, "2027-01-10")).toEqual({
    remindedOn: "2026-12-12",
    until: "2027-01-11",
  });
  expect(waitingFor("2026-12-12", 30, "2027-01-11")).toBeNull();
  expect(waitingFor(null, 30, "2027-01-11")).toBeNull();
});

it("offers the period of the branch with the usual ones", () => {
  expect(periodChoices(60)).toEqual([30, 60, 90]);
  expect(periodChoices(45)).toEqual([30, 45, 60, 90]);
});

const fine = {
  acceptsReminders: true,
  hasOpenOrder: false,
  hasPackage: false,
  awayDays: 84,
  minimumDays: 30,
  waiting: null,
  sentToday: 19,
};
it.each([
  [{ acceptsReminders: false }, "tidak mau"],
  [{ waiting: { remindedOn: "2026-12-12", until: "2027-01-11" } }, "Tunggu sampai 11 Jan"],
  [{ hasOpenOrder: true }, "masih di toko"],
  [{ hasPackage: true }, "masih aktif"],
  [{ awayDays: 30 }, "baru saja datang"],
  [{ awayDays: null }, "baru saja datang"],
  [{ sentToday: 20 }, "20 pengingat hari ini"],
])("refuses %o", (change, message) =>
  expect(() => assertCanRemind({ ...fine, ...change })).toThrow(message),
);
it("allows the rest", () => expect(() => assertCanRemind(fine)).not.toThrow());

const people = { customerName: "Bu Nur", shopName: "LaundryKu" };
const discount = { amount: 10_000, validUntil: "2027-01-26" };
const oneLine =
  "Halo {nama}, ini {toko}. Lama tidak mampir. Ada diskon {nilai} sampai {tanggal}. Sebut nama Anda. Balas STOP untuk berhenti.";

it("fills in the discount", () => {
  expect(reminderText(oneLine, { ...people, discount })).toBe(
    "Halo Bu Nur, ini LaundryKu. Lama tidak mampir. Ada diskon Rp10.000 sampai 26 Januari 2027. Sebut nama Anda. Balas STOP untuk berhenti.",
  );
});

it("leaves the discount out, but always tells how to stop", () => {
  const text = "Halo {nama}, ini {toko}. Lama tidak mampir.";
  const plain =
    "Halo Bu Nur, ini LaundryKu. Lama tidak mampir.\n\nTidak ingin menerima pesan seperti ini? Balas STOP.";
  expect(reminderText(oneLine, { ...people, discount: null })).toBe(plain);
  expect(reminderText(text, { ...people, discount })).toBe(plain);
  expect(
    reminderText(
      `${text}\n\nAda diskon {nilai}. Sebut nama Anda.\n\nTidak ingin menerima pesan seperti ini? Balas STOP.`,
      { ...people, discount: null },
    ),
  ).toBe(plain);
});

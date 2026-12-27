import { describe, expect, it } from "vitest";
import { instantAt } from "@/shared/lib/dates";
import { assertCanMove, suggestDueOn, summarizeQuantity, toTrackingStage } from "./domain";

const order = { status: "washing", holdReason: null, cancelledAt: null } as const;

describe("assertCanMove", () => {
  it("allows the next step and skipping forward", () => {
    expect(() => assertCanMove(order, { from: "washing", to: "drying" })).not.toThrow();
    expect(() => assertCanMove(order, { from: "washing", to: "packing" })).not.toThrow();
  });
  it.each([
    ["CONFLICT", order, { from: "received", to: "drying" }],
    ["RULE_VIOLATION", order, { from: "washing", to: "received" }],
    ["RULE_VIOLATION", order, { from: "washing", to: "washing" }],
    ["RULE_VIOLATION", order, { from: "washing", to: "ready" }],
    ["RULE_VIOLATION", order, { from: "washing", to: "completed" }],
    ["RULE_VIOLATION", { ...order, holdReason: "Noda" }, { from: "washing", to: "drying" }],
    ["RULE_VIOLATION", { ...order, cancelledAt: new Date() }, { from: "washing", to: "drying" }],
  ] as const)("rejects with %s", (code, current, input) => {
    expect(() => assertCanMove(current, input)).toThrow(expect.objectContaining({ code }));
  });
});

it("hides shop steps from customers", () => expect(toTrackingStage("ironing")).toBe("processing"));

it("promises the slowest service, and never a time that has passed", () => {
  const at = (time: string) => instantAt("2026-12-27", time, "Asia/Jakarta");
  expect(suggestDueOn(at("09:00"), 2, "Asia/Jakarta")).toBe("2026-12-29");
  expect(suggestDueOn(at("09:00"), 0, "Asia/Jakarta")).toBe("2026-12-27");
  expect(suggestDueOn(at("18:00"), 0, "Asia/Jakarta")).toBe("2026-12-28");
});

it("adds up kilos and pieces separately", () =>
  expect(
    summarizeQuantity([
      { unit: "kg", quantity: 3.2 },
      { unit: "piece", quantity: 2 },
      { unit: "kg", quantity: 0.1 },
      { unit: "piece", quantity: 1 },
    ]),
  ).toBe("3,3 kg, 3 potong"));

import { expect, it } from "vitest";
import { describeError, keepErrorsPrivate } from "./log";

const failure = new Error("Failed query: insert params: Bu Lestari, 6281234567890", {
  cause: Object.assign(new Error("Key (whatsapp)=(6281234567890) already exists"), {
    code: "23505",
    constraint: "customers_whatsapp_key",
    detail: "Key (whatsapp)=(6281234567890)",
  }),
});

it("logs where a query failed, not what was sent", () => {
  const text = JSON.stringify(describeError(failure));
  expect(text).toContain("23505");
  expect(text).toContain("customers_whatsapp_key");
  expect(text).not.toMatch(/Lestari|62812/);
});

it("applies the same rule to errors printed by the framework", () => {
  const lines: unknown[] = [];
  const target = { error: (...values: unknown[]) => void lines.push(...values) };
  keepErrorsPrivate(target);
  target.error("Page failed", failure);
  expect(lines[0]).toBe("Page failed");
  expect(String(lines[1])).not.toMatch(/Lestari|62812/);
});

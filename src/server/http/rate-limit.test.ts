import { expect, it } from "vitest";
import { createRateLimit } from "./rate-limit";

it("stops one address without touching another, and lets it back in later", () => {
  const allow = createRateLimit({ limit: 2, windowMs: 1000 });
  expect([allow("a", 0), allow("a", 1), allow("a", 2), allow("b", 3)]).toEqual([
    true,
    true,
    false,
    true,
  ]);
  expect(allow("a", 1001)).toBe(true);
});

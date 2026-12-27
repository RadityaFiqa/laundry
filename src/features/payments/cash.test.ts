import { expect, it } from "vitest";
import { likelyCash, likelyDeposits } from "./cash";

it("suggests the notes a customer would hand over", () => {
  expect(likelyCash(75_600)).toEqual([80_000, 100_000]);
  expect(likelyCash(25_600)).toEqual([30_000, 40_000, 50_000]);
  expect(likelyCash(100_000)).toEqual([]);
});
it("suggests only deposits below the total", () =>
  expect(likelyDeposits(45_000)).toEqual([20_000, 40_000]));

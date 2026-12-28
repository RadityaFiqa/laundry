import { expect, it } from "vitest";
import { stepTo } from "./navigation";

it.each([
  ["leaving the orders adds an entry", "/s/a/orders", "/s/a/customers", undefined, "push"],
  [
    "other screens replace each other",
    "/s/a/customers",
    "/s/a/customers/new",
    "/s/a/orders",
    "replace",
  ],
  ["returning to the orders goes back", "/s/a/orders/new", "/s/a/orders", "/s/a/orders", "back"],
  [
    "without orders below, they take the place",
    "/s/a/settings",
    "/s/a/orders",
    undefined,
    "replace",
  ],
  [
    "the orders of another branch are not the same",
    "/s/a/settings",
    "/s/b/orders",
    "/s/a/orders",
    "replace",
  ],
  [
    "changing branch on the orders adds nothing",
    "/s/a/orders",
    "/s/b/orders",
    undefined,
    "replace",
  ],
  ["choosing a branch leaves the list", "/shops", "/s/a/orders", undefined, "replace"],
  ["customers keep the normal history", "/t/code", "/t/code/feedback", undefined, "push"],
])("%s", (_name, from, href, previous, step) => {
  expect(stepTo(from, href, previous)).toBe(step);
});

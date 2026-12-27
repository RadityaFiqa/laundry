import { afterAll, beforeAll, expect, it } from "vitest";
import type { ShopActor } from "@/modules/identity";
import { createOrder, getOrder, quoteOrder } from "@/modules/orders";
import { DEFAULT_HOURS, setOpeningHours } from "@/modules/shops";
import { closeDb } from "@/server/db/client";
import { addDays, dayOf, instantAt, weekdayOf } from "@/shared/lib/dates";
import { freshSeed, orderInput } from "./helpers";

let data: Awaited<ReturnType<typeof freshSeed>>;
let owner: ShopActor;
beforeAll(async () => {
  data = await freshSeed();
  owner = data.as.owner;
});
afterAll(closeDb);

it("promises the next open day, and leaves stored orders alone", async () => {
  const before = await createOrder(owner, orderInput(data));
  const zone = owner.timeZone;
  const today = dayOf(new Date(), zone);
  // Closed on the day the order would be ready.
  const readyDay = weekdayOf(dayOf(new Date(before.dueAt), zone));
  const hours = DEFAULT_HOURS.filter((day) => day.weekday !== readyDay).map((day) => ({
    ...day,
    closesAt: "15:00",
  }));
  await setOpeningHours(owner, hours);
  const input = orderInput(data);
  const quote = await quoteOrder(owner, input);
  expect(quote.readyTimes[readyDay - 1]).toBeNull();
  expect(quote.suggestedDueOn).toBe(addDays(dayOf(new Date(before.dueAt), zone), 1));
  const order = await createOrder(owner, input);
  expect(order.dueAt).toBe(instantAt(quote.suggestedDueOn, "15:00", zone).toISOString());
  expect((await getOrder(owner, before.id)).dueAt).toBe(before.dueAt);
  // A closed day can still be chosen on purpose.
  const chosen = addDays(today, 7 + ((readyDay - weekdayOf(today) + 7) % 7));
  const onPurpose = await createOrder(owner, orderInput(data, { dueOn: chosen }));
  expect(dayOf(new Date(onPurpose.dueAt), zone)).toBe(chosen);
  await setOpeningHours(owner, DEFAULT_HOURS);
});

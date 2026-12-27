"use client";
import { z } from "zod";
import { createStoredValue, useStoredValue } from "@/shared/lib/stored-value";

/**
 * Who is reminded one after another. It holds ids only, no names or numbers. Every id is made
 * once, so trying again after a dropped connection does not make a second reminder.
 */
const queueSchema = z.object({
  shop: z.string(),
  items: z.array(z.object({ reminderId: z.uuid(), customerId: z.uuid() })).min(1),
  position: z.int().min(0),
  opened: z.int().min(0),
});
export type ReminderQueue = z.infer<typeof queueSchema>;

const store = createStoredValue(
  "laundryku.reminders",
  (value) => queueSchema.safeParse(value).data ?? null,
);

export function startQueue(shop: string, customerIds: string[]) {
  const items = customerIds.map((customerId) => ({ reminderId: crypto.randomUUID(), customerId }));
  store.write({ shop, items, position: 0, opened: 0 });
}

export function useQueue(shop: string) {
  const queue = useStoredValue(store);
  return queue && queue.shop !== shop ? null : queue;
}

export function goOn(queue: ReminderQueue, wasOpened: boolean) {
  store.write({
    ...queue,
    position: queue.position + 1,
    opened: queue.opened + (wasOpened ? 1 : 0),
  });
}
export const clearQueue = () => store.write(null);

import { closeDb, inTransaction } from "@/server/db/client";
import { services, shop } from "@/server/db/schema";
import { SHOP, serviceRows } from "./shop-data";

/** Safe to run again: it only fills what is still empty. */
const result = await inTransaction(null, async (tx) => {
  const [created] = await tx.insert(shop).values(SHOP).onConflictDoNothing().returning();
  const hasServices = (await tx.$count(services)) > 0;
  if (!hasServices) await tx.insert(services).values(serviceRows());
  return { shop: Boolean(created), services: !hasServices };
});
console.log(`Shop data: ${result.shop ? "added" : "already there, left as it is"}`);
console.log(
  `Services and prices: ${result.services ? "added" : "already there, left as they are"}`,
);
await closeDb();

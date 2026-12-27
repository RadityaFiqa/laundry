import { redirect } from "next/navigation";
import { listShops } from "@/modules/identity";
import { requirePageEmployee } from "@/server/http/session";

/** Straight into the branch when there is nothing to choose. */
export default async function Home() {
  const shops = await listShops(await requirePageEmployee());
  const [only] = shops;
  redirect(only && shops.length === 1 ? `/s/${only.code}/orders` : "/shops");
}

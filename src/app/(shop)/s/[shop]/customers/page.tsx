import { CustomerList } from "@/features/customers/customer-list";
import { BottomNav } from "@/features/shell/bottom-nav";
import { ShopSwitcher } from "@/features/shell/shop-switcher";
import { customerFilterSchema, LAPSED_DAYS } from "@/modules/customers/contract";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen } from "@/shared/ui/screen";

export default async function CustomersPage({
  params,
  searchParams,
}: PageProps<"/s/[shop]/customers">) {
  const { shop } = await params;
  const actor = await requirePageShop(shop, "customers:manage");
  const show = customerFilterSchema.safeParse((await searchParams).show).data ?? "all";
  return (
    <Screen nav>
      <ShopSwitcher
        shop={shop}
        name={actor.shopName}
        section="customers"
        isOwner={actor.role === "owner"}
      />
      <h1 className="font-bold text-2xl">Pelanggan</h1>
      <Hydrate
        load={(client) => [
          client.prefetchQuery(
            trpc.customers.list.queryOptions({ shop, query: "", show, lapsedDays: LAPSED_DAYS }),
          ),
        ]}
      >
        <CustomerList initialShow={show} />
      </Hydrate>
      <BottomNav shop={shop} current="/customers" viewer={actor.role} />
    </Screen>
  );
}

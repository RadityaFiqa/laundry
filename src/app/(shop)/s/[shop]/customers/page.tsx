import { Plus } from "lucide-react";
import { CustomerList } from "@/features/customers/customer-list";
import { CustomerTabs } from "@/features/customers/customer-tabs";
import { PackageHolders } from "@/features/packages/package-holders";
import { BottomNav } from "@/features/shell/bottom-nav";
import { ShopSwitcher } from "@/features/shell/shop-switcher";
import { customerTabSchema } from "@/modules/customers/contract";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { HeaderLink } from "@/shared/ui/header-link";
import { Screen } from "@/shared/ui/screen";

export default async function CustomersPage({
  params,
  searchParams,
}: PageProps<"/s/[shop]/customers">) {
  const { shop } = await params;
  const actor = await requirePageShop(shop, "customers:manage");
  const tab = customerTabSchema.catch("all").parse((await searchParams).show ?? "all");
  return (
    <Screen nav>
      <ShopSwitcher
        shop={shop}
        name={actor.shopName}
        section="customers"
        isOwner={actor.role === "owner"}
      />
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-bold text-2xl">Pelanggan</h1>
        {tab === "package" ? (
          <HeaderLink href={`/s/${shop}/customers/packages/new`} icon={Plus}>
            Jual paket
          </HeaderLink>
        ) : (
          <HeaderLink href={`/s/${shop}/customers/new`} icon={Plus}>
            Tambah
          </HeaderLink>
        )}
      </header>
      <CustomerTabs shop={shop} current={tab} />
      {tab === "package" ? (
        <Hydrate
          load={(client) => [client.prefetchQuery(trpc.packages.holders.queryOptions({ shop }))]}
        >
          <PackageHolders />
        </Hydrate>
      ) : (
        <Hydrate
          load={(client) => [
            client.prefetchInfiniteQuery(
              trpc.customers.list.infiniteQueryOptions(
                { shop, query: "" },
                { getNextPageParam: (page) => page.nextCursor },
              ),
            ),
          ]}
        >
          <CustomerList />
        </Hydrate>
      )}
      <BottomNav shop={shop} current="/customers" viewer={actor.role} />
    </Screen>
  );
}

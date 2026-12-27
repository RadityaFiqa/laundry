import { CustomerList } from "@/features/customers/customer-list";
import { BottomNav } from "@/features/shell/bottom-nav";
import { customerFilterSchema, LAPSED_DAYS } from "@/modules/customers/contract";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen } from "@/shared/ui/screen";

export default async function CustomersPage({ searchParams }: PageProps<"/customers">) {
  const { role } = await requirePageEmployee("customers:manage");
  const show = customerFilterSchema.safeParse((await searchParams).show).data ?? "all";
  return (
    <Screen nav>
      <h1 className="font-bold text-2xl">Pelanggan</h1>
      <Hydrate
        load={(client) => [
          client.prefetchQuery(
            trpc.customers.list.queryOptions({ query: "", show, lapsedDays: LAPSED_DAYS }),
          ),
        ]}
      >
        <CustomerList initialShow={show} />
      </Hydrate>
      <BottomNav current="/customers" viewer={role} />
    </Screen>
  );
}

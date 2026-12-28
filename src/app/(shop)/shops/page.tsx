import { Plus } from "lucide-react";
import { LogoutButton } from "@/features/auth/logout-button";
import { ShopList } from "@/features/shops/shop-list";
import { can } from "@/modules/identity";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { ButtonLink } from "@/shared/ui/button";
import { Link } from "@/shared/ui/link";
import { Screen } from "@/shared/ui/screen";

export default async function ShopsPage() {
  const employee = await requirePageEmployee();
  const isOwner = can(employee.role, "shops:manage");
  return (
    <Screen>
      <header className="flex items-center justify-between">
        <h1 className="font-bold text-2xl">Pilih cabang</h1>
        {isOwner && (
          <Link
            href="/shops/new"
            className="-my-2 flex min-h-12 items-center gap-1 font-semibold text-[15px] text-primary-pressed"
          >
            <Plus aria-hidden size={20} />
            Tambah
          </Link>
        )}
      </header>
      <Hydrate load={(client) => [client.prefetchQuery(trpc.orders.shops.queryOptions())]}>
        <ShopList />
      </Hydrate>
      {isOwner && (
        <ButtonLink size="md" variant="secondary" href="/dashboard">
          Ringkasan semua cabang
        </ButtonLink>
      )}
      <LogoutButton />
    </Screen>
  );
}

import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import Link from "next/link";
import { LogoutButton } from "@/features/auth/logout-button";
import { ShopList } from "@/features/shops/shop-list";
import { can } from "@/modules/identity";
import { requirePageEmployee } from "@/server/http/session";
import { getServerQueryClient, trpc } from "@/server/trpc/server";

export default async function ShopsPage() {
  const employee = await requirePageEmployee();
  const queryClient = getServerQueryClient();
  await queryClient.prefetchQuery(trpc.shops.list.queryOptions());
  return (
    <main className="mx-auto flex max-w-md flex-col gap-3 p-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-bold text-2xl">Pilih cabang</h1>
        <div className="flex items-center gap-2">
          {can(employee.role, "employees:manage") && (
            <Link href="/team" className="font-semibold text-[15px] text-primary">
              Karyawan
            </Link>
          )}
          <LogoutButton />
        </div>
      </header>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ShopList canManage={can(employee.role, "shops:manage")} />
      </HydrationBoundary>
    </main>
  );
}

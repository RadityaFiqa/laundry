import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OpeningHoursForm } from "@/features/shops/opening-hours-form";
import { can } from "@/modules/identity";
import { requirePageShop } from "@/server/http/session";
import { getServerQueryClient, trpc } from "@/server/trpc/server";

export default async function HoursPage({ params }: { params: Promise<{ shop: string }> }) {
  const { shop } = await params;
  const actor = await requirePageShop(shop);
  if (!can(actor.role, "shops:manage")) notFound();
  const queryClient = getServerQueryClient();
  await queryClient.prefetchQuery(trpc.shops.hours.queryOptions({ shop }));
  return (
    <main className="mx-auto flex max-w-md flex-col gap-3 p-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-2xl">Jam buka</h1>
          <p className="text-text-muted">{actor.shopName}</p>
        </div>
        <Link href="/shops" className="font-semibold text-[15px] text-primary">
          Cabang
        </Link>
      </header>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <OpeningHoursForm shop={shop} />
      </HydrationBoundary>
    </main>
  );
}

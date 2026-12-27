import { notFound } from "next/navigation";
import { z } from "zod";
import { PayPackage } from "@/features/packages/sell-package";
import { requirePageShop } from "@/server/http/session";
import { Screen } from "@/shared/ui/screen";

export default async function PayPackagePage({
  params,
  searchParams,
}: PageProps<"/s/[shop]/customers/packages/new/payment">) {
  const { shop } = await params;
  await requirePageShop(shop, "orders:create");
  const query = await searchParams;
  const customerId = z.uuid().safeParse(query.customer).data;
  const packageId = z.uuid().safeParse(query.package).data;
  if (!customerId || !packageId) notFound();
  return (
    <Screen>
      <PayPackage customerId={customerId} packageId={packageId} />
    </Screen>
  );
}

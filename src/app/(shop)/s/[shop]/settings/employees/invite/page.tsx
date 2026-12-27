import { Invite } from "@/features/employees/invite";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function InvitePage({
  params,
}: PageProps<"/s/[shop]/settings/employees/invite">) {
  const { shop } = await params;
  await requirePageShop(shop, "employees:manage");
  return (
    <Screen>
      <ScreenHeader title="Tambah karyawan" back={`/s/${shop}/settings/employees`} />
      <Hydrate load={(client) => [client.prefetchQuery(trpc.employees.team.queryOptions())]}>
        <Invite />
      </Hydrate>
    </Screen>
  );
}

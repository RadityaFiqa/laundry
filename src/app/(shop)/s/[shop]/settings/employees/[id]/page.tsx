import { EmployeeDetail } from "@/features/employees/employee-detail";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen } from "@/shared/ui/screen";

export default async function EmployeePage({
  params,
}: PageProps<"/s/[shop]/settings/employees/[id]">) {
  const { shop, id } = await params;
  const actor = await requirePageShop(shop, "employees:manage");
  return (
    <Screen>
      <Hydrate load={(client) => [client.prefetchQuery(trpc.employees.team.queryOptions())]}>
        <EmployeeDetail id={id} timeZone={actor.timeZone} renderedAt={Date.now()} />
      </Hydrate>
    </Screen>
  );
}

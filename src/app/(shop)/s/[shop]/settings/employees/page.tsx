import { EmployeeList } from "@/features/employees/employee-list";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function EmployeesPage({ params }: PageProps<"/s/[shop]/settings/employees">) {
  const { shop } = await params;
  const actor = await requirePageShop(shop, "employees:manage");
  return (
    <Screen>
      <ScreenHeader title="Karyawan" back={`/s/${shop}/settings`} />
      <Hydrate
        load={(client) => [
          client.prefetchQuery(trpc.employees.team.queryOptions()),
          client.prefetchQuery(trpc.employees.recentChanges.queryOptions()),
        ]}
      >
        <EmployeeList timeZone={actor.timeZone} renderedAt={Date.now()} />
      </Hydrate>
    </Screen>
  );
}

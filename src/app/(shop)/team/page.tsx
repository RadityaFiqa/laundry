import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Team } from "@/features/employees/team";
import { can } from "@/modules/identity";
import { requirePageEmployee } from "@/server/http/session";
import { getServerQueryClient, trpc } from "@/server/trpc/server";

export default async function TeamPage() {
  const employee = await requirePageEmployee();
  if (!can(employee.role, "employees:manage")) notFound();
  const queryClient = getServerQueryClient();
  await queryClient.prefetchQuery(trpc.employees.team.queryOptions());
  return (
    <main className="mx-auto flex max-w-md flex-col gap-3 p-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-bold text-2xl">Karyawan</h1>
        <Link href="/shops" className="font-semibold text-[15px] text-primary">
          Cabang
        </Link>
      </header>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <Team />
      </HydrationBoundary>
    </main>
  );
}

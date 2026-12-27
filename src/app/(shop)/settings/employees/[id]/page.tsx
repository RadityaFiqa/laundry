import { EmployeeDetail } from "@/features/employees/employee-detail";
import { requirePageEmployee } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function EmployeePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageEmployee("employees:manage");
  return (
    <Screen>
      <ScreenHeader title="Akun karyawan" back="/settings/employees" />
      <EmployeeDetail id={(await params).id} />
    </Screen>
  );
}

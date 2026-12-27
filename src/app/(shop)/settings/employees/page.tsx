import { EmployeeList } from "@/features/employees/employee-list";
import { requirePageEmployee } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function EmployeesPage() {
  await requirePageEmployee("employees:manage");
  return (
    <Screen>
      <ScreenHeader title="Karyawan" back="/settings" />
      <EmployeeList />
    </Screen>
  );
}

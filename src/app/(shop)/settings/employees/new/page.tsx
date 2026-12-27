import { NewEmployeeForm } from "@/features/employees/new-employee-form";
import { requirePageEmployee } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function NewEmployeePage() {
  await requirePageEmployee("employees:manage");
  return (
    <Screen>
      <ScreenHeader title="Tambah karyawan" back="/settings/employees" />
      <NewEmployeeForm />
    </Screen>
  );
}

import { ScanScreen } from "@/features/scan/scan-screen";
import { requirePageEmployee } from "@/server/http/session";

export default async function ScanPage() {
  const { role } = await requirePageEmployee();
  return <ScanScreen canPay={role !== "operator"} />;
}

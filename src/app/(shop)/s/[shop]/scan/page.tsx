import { ScanScreen } from "@/features/scan/scan-screen";
import { requirePageShop } from "@/server/http/session";

export default async function ScanPage({ params }: PageProps<"/s/[shop]/scan">) {
  const { shop } = await params;
  const { role } = await requirePageShop(shop);
  return <ScanScreen canPay={role !== "operator"} />;
}

import { reportWorkbook } from "@/features/reports/workbook";
import { periodInput } from "@/modules/expenses/contract";
import { enterShop } from "@/modules/identity";
import { getReportDetails } from "@/modules/reports";
import { requireEmployee } from "@/server/http/session";
import { AppError } from "@/shared/lib/app-error";

const STATUS: Partial<Record<AppError["code"], number>> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
};

export async function GET(request: Request, { params }: RouteContext<"/s/[shop]/reports/export">) {
  const query = Object.fromEntries(new URL(request.url).searchParams);
  const period = periodInput.safeParse(query);
  if (!period.success) return new Response("Tanggal belum benar.", { status: 400 });
  try {
    const details = await getReportDetails(
      await enterShop(await requireEmployee(), (await params).shop),
      period.data,
    );
    const file = await reportWorkbook(details, period.data);
    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="laporan-${period.data.from}-${period.data.to}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (!(error instanceof AppError)) throw error;
    return new Response(error.message, { status: STATUS[error.code] ?? 400 });
  }
}

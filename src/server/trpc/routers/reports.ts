import { periodInput } from "@/modules/expenses/contract";
import { getAllShops, getDashboard, getReport } from "@/modules/reports";
import { allShopsSchema, dashboardSchema, reportSchema } from "@/modules/reports/contract";
import { employeeProcedure, router, shopProcedure } from "../init";

export const reportsRouter = router({
  allShops: employeeProcedure
    .input(periodInput)
    .output(allShopsSchema)
    .query(({ ctx, input }) => getAllShops(ctx.actor, input)),

  dashboard: shopProcedure
    .input(periodInput)
    .output(dashboardSchema)
    .query(({ ctx, input }) => getDashboard(ctx.actor, input)),

  report: shopProcedure
    .input(periodInput)
    .output(reportSchema)
    .query(({ ctx, input }) => getReport(ctx.actor, input)),
});

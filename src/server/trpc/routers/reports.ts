import { periodInput } from "@/modules/expenses/contract";
import { getDashboard, getReport } from "@/modules/reports";
import { dashboardSchema, reportSchema } from "@/modules/reports/contract";
import { employeeProcedure, router } from "../init";

export const reportsRouter = router({
  dashboard: employeeProcedure
    .input(periodInput)
    .output(dashboardSchema)
    .query(({ ctx, input }) => getDashboard(ctx.actor, input)),

  report: employeeProcedure
    .input(periodInput)
    .output(reportSchema)
    .query(({ ctx, input }) => getReport(ctx.actor, input)),
});

import { z } from "zod";
import {
  changeRole,
  createEmployee,
  listEmployees,
  listRecentChanges,
  resetPassword,
  resetTwoFactor,
  setEmployeeActive,
} from "@/modules/identity";
import {
  activitySchema,
  createEmployeeInput,
  employeeListSchema,
  employeeRoleSchema,
  temporaryPasswordSchema,
} from "@/modules/identity/contract";
import { employeeProcedure, router } from "../init";

const byId = z.object({ id: z.uuid() });

export const employeesRouter = router({
  list: employeeProcedure.output(employeeListSchema).query(({ ctx }) => listEmployees(ctx.actor)),

  recentChanges: employeeProcedure
    .output(activitySchema)
    .query(({ ctx }) => listRecentChanges(ctx.actor)),

  create: employeeProcedure
    .input(createEmployeeInput)
    .output(temporaryPasswordSchema)
    .mutation(({ ctx, input }) => createEmployee(ctx.actor, input)),

  changeRole: employeeProcedure
    .input(byId.extend({ role: employeeRoleSchema }))
    .mutation(({ ctx, input }) => changeRole(ctx.actor, input.id, input.role)),

  setActive: employeeProcedure
    .input(byId.extend({ isActive: z.boolean() }))
    .mutation(({ ctx, input }) => setEmployeeActive(ctx.actor, input.id, input.isActive)),

  resetPassword: employeeProcedure
    .input(byId)
    .output(temporaryPasswordSchema)
    .mutation(({ ctx, input }) => resetPassword(ctx.actor, input.id)),

  resetTwoFactor: employeeProcedure
    .input(byId)
    .mutation(({ ctx, input }) => resetTwoFactor(ctx.actor, input.id)),
});

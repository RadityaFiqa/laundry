import { z } from "zod";
import {
  approveEmployee,
  changeAccess,
  createPasswordLink,
  getTeam,
  listRecentChanges,
  rejectEmployee,
  replaceJoinLink,
  resetTwoFactor,
  setEmployeeActive,
  setRegistrationOpen,
} from "@/modules/identity";
import {
  activitySchema,
  employeeAccessInput,
  passwordLinkSchema,
  teamSchema,
} from "@/modules/identity/contract";
import { employeeProcedure, router } from "../init";

const byId = z.object({ id: z.uuid() });

/** People belong to the laundry, not to one branch. */
export const employeesRouter = router({
  team: employeeProcedure.output(teamSchema).query(({ ctx }) => getTeam(ctx.actor)),

  recentChanges: employeeProcedure
    .output(activitySchema)
    .query(({ ctx }) => listRecentChanges(ctx.actor)),

  approve: employeeProcedure
    .input(employeeAccessInput)
    .mutation(({ ctx, input }) => approveEmployee(ctx.actor, input)),

  reject: employeeProcedure
    .input(byId)
    .mutation(({ ctx, input }) => rejectEmployee(ctx.actor, input.id)),

  changeAccess: employeeProcedure
    .input(employeeAccessInput)
    .mutation(({ ctx, input }) => changeAccess(ctx.actor, input)),

  setActive: employeeProcedure
    .input(byId.extend({ isActive: z.boolean() }))
    .mutation(({ ctx, input }) => setEmployeeActive(ctx.actor, input.id, input.isActive)),

  createPasswordLink: employeeProcedure
    .input(byId)
    .output(passwordLinkSchema)
    .mutation(({ ctx, input }) => createPasswordLink(ctx.actor, input.id)),

  resetTwoFactor: employeeProcedure
    .input(byId)
    .mutation(({ ctx, input }) => resetTwoFactor(ctx.actor, input.id)),

  setRegistrationOpen: employeeProcedure
    .input(z.object({ open: z.boolean() }))
    .mutation(({ ctx, input }) => setRegistrationOpen(ctx.actor, input.open)),

  replaceJoinLink: employeeProcedure.mutation(({ ctx }) => replaceJoinLink(ctx.actor)),
});

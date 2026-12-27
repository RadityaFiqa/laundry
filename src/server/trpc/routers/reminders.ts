import { z } from "zod";
import {
  getReminderPreview,
  getReminderResults,
  listAwayCustomers,
  recordReminder,
} from "@/modules/reminders";
import {
  awayListInput,
  awayListSchema,
  recordedReminderSchema,
  recordReminderInput,
  reminderPreviewSchema,
  reminderResultsSchema,
} from "@/modules/reminders/contract";
import { router, shopProcedure } from "../init";

export const remindersRouter = router({
  away: shopProcedure
    .input(awayListInput)
    .output(awayListSchema)
    .query(({ ctx, input }) => listAwayCustomers(ctx.actor, input)),

  preview: shopProcedure
    .input(z.object({ customerId: z.uuid() }))
    .output(reminderPreviewSchema)
    .query(({ ctx, input }) => getReminderPreview(ctx.actor, input.customerId)),

  record: shopProcedure
    .input(recordReminderInput)
    .output(recordedReminderSchema)
    .mutation(({ ctx, input }) => recordReminder(ctx.actor, input)),

  results: shopProcedure
    .output(reminderResultsSchema)
    .query(({ ctx }) => getReminderResults(ctx.actor)),
});

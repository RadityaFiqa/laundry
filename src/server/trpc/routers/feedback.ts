import { z } from "zod";
import { getFeedbackInbox, resolveFeedback, submitFeedback } from "@/modules/feedback";
import { feedbackInboxSchema, submitFeedbackInput } from "@/modules/feedback/contract";
import { employeeProcedure, publicProcedure, router } from "../init";

export const feedbackRouter = router({
  submit: publicProcedure.input(submitFeedbackInput).mutation(({ input }) => submitFeedback(input)),

  inbox: employeeProcedure
    .output(feedbackInboxSchema)
    .query(({ ctx }) => getFeedbackInbox(ctx.actor)),

  resolve: employeeProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(({ ctx, input }) => resolveFeedback(ctx.actor, input.id)),
});

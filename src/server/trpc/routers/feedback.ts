import { z } from "zod";
import { getFeedbackInbox, resolveFeedback, submitFeedback } from "@/modules/feedback";
import { feedbackInboxSchema, submitFeedbackInput } from "@/modules/feedback/contract";
import { publicProcedure, router, shopProcedure } from "../init";

export const feedbackRouter = router({
  submit: publicProcedure.input(submitFeedbackInput).mutation(({ input }) => submitFeedback(input)),

  inbox: shopProcedure.output(feedbackInboxSchema).query(({ ctx }) => getFeedbackInbox(ctx.actor)),

  resolve: shopProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(({ ctx, input }) => resolveFeedback(ctx.actor, input.id)),
});

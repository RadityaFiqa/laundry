import {
  getShopSettings,
  updateFeedbackSettings,
  updateShopMessages,
  updateShopProfile,
} from "@/modules/shop";
import {
  feedbackSettingsInput,
  shopMessagesInput,
  shopProfileInput,
  shopSettingsSchema,
} from "@/modules/shop/contract";
import { employeeProcedure, router } from "../init";

export const shopRouter = router({
  settings: employeeProcedure
    .output(shopSettingsSchema)
    .query(({ ctx }) => getShopSettings(ctx.actor)),

  updateProfile: employeeProcedure
    .input(shopProfileInput)
    .mutation(({ ctx, input }) => updateShopProfile(ctx.actor, input)),

  updateMessages: employeeProcedure
    .input(shopMessagesInput)
    .mutation(({ ctx, input }) => updateShopMessages(ctx.actor, input)),

  updateFeedback: employeeProcedure
    .input(feedbackSettingsInput)
    .mutation(({ ctx, input }) => updateFeedbackSettings(ctx.actor, input)),
});

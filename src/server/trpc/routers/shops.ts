import { z } from "zod";
import { listShops } from "@/modules/identity";
import {
  createShop,
  getOpeningHours,
  getShopSettings,
  setOpeningHours,
  updateFeedbackSettings,
  updateReminderSettings,
  updateShopMessages,
  updateShopProfile,
} from "@/modules/shops";
import {
  createShopInput,
  feedbackSettingsInput,
  openingHoursSchema,
  reminderSettingsInput,
  shopListSchema,
  shopMessagesInput,
  shopProfileInput,
  shopSettingsSchema,
} from "@/modules/shops/contract";
import { employeeProcedure, router, shopProcedure } from "../init";

export const shopsRouter = router({
  list: employeeProcedure
    .output(shopListSchema)
    .query(async ({ ctx }) =>
      (await listShops(ctx.actor)).map(({ code, name }) => ({ code, name })),
    ),

  create: employeeProcedure
    .input(createShopInput)
    .mutation(({ ctx, input }) => createShop(ctx.actor, input)),

  settings: shopProcedure.output(shopSettingsSchema).query(({ ctx }) => getShopSettings(ctx.actor)),

  updateProfile: shopProcedure
    .input(z.object({ profile: shopProfileInput }))
    .mutation(({ ctx, input }) => updateShopProfile(ctx.actor, input.profile)),

  updateMessages: shopProcedure
    .input(z.object({ messages: shopMessagesInput }))
    .mutation(({ ctx, input }) => updateShopMessages(ctx.actor, input.messages)),

  updateFeedback: shopProcedure
    .input(z.object({ feedback: feedbackSettingsInput }))
    .mutation(({ ctx, input }) => updateFeedbackSettings(ctx.actor, input.feedback)),

  updateReminders: shopProcedure
    .input(z.object({ reminders: reminderSettingsInput }))
    .mutation(({ ctx, input }) => updateReminderSettings(ctx.actor, input.reminders)),

  hours: shopProcedure.query(({ ctx }) => getOpeningHours(ctx.actor)),

  setHours: shopProcedure
    .input(z.object({ hours: openingHoursSchema }))
    .mutation(({ ctx, input }) => setOpeningHours(ctx.actor, input.hours)),
});

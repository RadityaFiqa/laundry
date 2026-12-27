import { z } from "zod";
import { getPromotionOverview, savePromotion } from "@/modules/promotions";
import { promotionInput, promotionOverviewSchema } from "@/modules/promotions/contract";
import { router, shopProcedure } from "../init";

export const promotionsRouter = router({
  overview: shopProcedure
    .output(promotionOverviewSchema)
    .query(({ ctx }) => getPromotionOverview(ctx.actor)),

  /** Without an id it is new. */
  savePromotion: shopProcedure
    .input(z.object({ id: z.uuid().nullable(), promotion: promotionInput }))
    .mutation(({ ctx, input }) => savePromotion(ctx.actor, input.id, input.promotion)),
});

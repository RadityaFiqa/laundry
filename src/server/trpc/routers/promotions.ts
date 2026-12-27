import { z } from "zod";
import {
  getPromotionOverview,
  listPackagesForSale,
  savePackage,
  savePromotion,
} from "@/modules/promotions";
import {
  packageInput,
  packageSchema,
  promotionInput,
  promotionOverviewSchema,
} from "@/modules/promotions/contract";
import { router, shopProcedure } from "../init";

/** Without an id it is new. */
const id = z.uuid().nullable();

export const promotionsRouter = router({
  packagesForSale: shopProcedure
    .output(z.array(packageSchema))
    .query(({ ctx }) => listPackagesForSale(ctx.actor)),

  overview: shopProcedure
    .output(promotionOverviewSchema)
    .query(({ ctx }) => getPromotionOverview(ctx.actor)),

  savePromotion: shopProcedure
    .input(z.object({ id, promotion: promotionInput }))
    .mutation(({ ctx, input }) => savePromotion(ctx.actor, input.id, input.promotion)),

  savePackage: shopProcedure
    .input(z.object({ id, package: packageInput }))
    .mutation(({ ctx, input }) => savePackage(ctx.actor, input.id, input.package)),
});

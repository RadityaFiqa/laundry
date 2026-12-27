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
import { employeeProcedure, router } from "../init";

/** Without an id it is new. */
const id = z.uuid().nullable();

export const promotionsRouter = router({
  packagesForSale: employeeProcedure
    .output(z.array(packageSchema))
    .query(({ ctx }) => listPackagesForSale(ctx.actor)),

  overview: employeeProcedure
    .output(promotionOverviewSchema)
    .query(({ ctx }) => getPromotionOverview(ctx.actor)),

  savePromotion: employeeProcedure
    .input(z.object({ id, promotion: promotionInput }))
    .mutation(({ ctx, input }) => savePromotion(ctx.actor, input.id, input.promotion)),

  savePackage: employeeProcedure
    .input(z.object({ id, package: packageInput }))
    .mutation(({ ctx, input }) => savePackage(ctx.actor, input.id, input.package)),
});

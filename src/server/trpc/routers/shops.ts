import { z } from "zod";
import { listShops } from "@/modules/identity";
import { createShop, getOpeningHours, setOpeningHours } from "@/modules/shops";
import { createShopInput, openingHoursSchema, shopListSchema } from "@/modules/shops/contract";
import { employeeProcedure, router, shopProcedure } from "../init";

export const shopsRouter = router({
  list: employeeProcedure.output(shopListSchema).query(({ ctx }) => listShops(ctx.actor)),

  create: employeeProcedure
    .input(createShopInput)
    .mutation(({ ctx, input }) => createShop(ctx.actor, input)),

  hours: shopProcedure.query(({ ctx }) => getOpeningHours(ctx.actor)),

  setHours: shopProcedure
    .input(z.object({ hours: openingHoursSchema }))
    .mutation(({ ctx, input }) => setOpeningHours(ctx.actor, input.hours)),
});

import { z } from "zod";
import { createService, listServices, updateService } from "@/modules/catalog";
import { serviceInput, serviceSchema } from "@/modules/catalog/contract";
import { router, shopProcedure } from "../init";

export const catalogRouter = router({
  services: shopProcedure
    .output(z.array(serviceSchema))
    .query(({ ctx }) => listServices(ctx.actor)),

  create: shopProcedure
    .input(serviceInput)
    .mutation(({ ctx, input }) => createService(ctx.actor, input)),

  update: shopProcedure
    .input(serviceInput.extend({ id: z.uuid() }))
    .mutation(({ ctx, input: { id, shop: _shop, ...input } }) =>
      updateService(ctx.actor, id, input),
    ),
});

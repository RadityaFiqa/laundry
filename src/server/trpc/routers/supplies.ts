import { z } from "zod";
import { countSupplies, listSupplies, saveSupply } from "@/modules/supplies";
import { countInput, supplyInput, supplySchema } from "@/modules/supplies/contract";
import { router, shopProcedure } from "../init";

export const suppliesRouter = router({
  list: shopProcedure.output(z.array(supplySchema)).query(({ ctx }) => listSupplies(ctx.actor)),

  save: shopProcedure
    .input(supplyInput.extend({ id: z.uuid().nullable() }))
    .mutation(({ ctx, input: { id, shop: _shop, ...input } }) => saveSupply(ctx.actor, id, input)),

  count: shopProcedure
    .input(countInput)
    .mutation(({ ctx, input }) => countSupplies(ctx.actor, input)),
});

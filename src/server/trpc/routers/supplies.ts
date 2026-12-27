import { z } from "zod";
import { countSupplies, listSupplies, saveSupply } from "@/modules/supplies";
import { countInput, supplyInput, supplySchema } from "@/modules/supplies/contract";
import { employeeProcedure, router } from "../init";

export const suppliesRouter = router({
  list: employeeProcedure.output(z.array(supplySchema)).query(({ ctx }) => listSupplies(ctx.actor)),

  save: employeeProcedure
    .input(supplyInput.extend({ id: z.uuid().nullable() }))
    .mutation(({ ctx, input: { id, ...input } }) => saveSupply(ctx.actor, id, input)),

  count: employeeProcedure
    .input(countInput)
    .mutation(({ ctx, input }) => countSupplies(ctx.actor, input)),
});

import { z } from "zod";
import { createService, listServices, updateService } from "@/modules/catalog";
import { serviceInput, serviceSchema } from "@/modules/catalog/contract";
import { employeeProcedure, router } from "../init";

export const catalogRouter = router({
  services: employeeProcedure
    .output(z.array(serviceSchema))
    .query(({ ctx }) => listServices(ctx.actor)),

  create: employeeProcedure
    .input(serviceInput)
    .mutation(({ ctx, input }) => createService(ctx.actor, input)),

  update: employeeProcedure
    .input(serviceInput.extend({ id: z.uuid() }))
    .mutation(({ ctx, input: { id, ...input } }) => updateService(ctx.actor, id, input)),
});

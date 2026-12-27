import { z } from "zod";
import { receivePayment, voidPayment } from "@/modules/payments";
import { paymentInput, reasonSchema } from "@/modules/payments/contract";
import { router, shopProcedure } from "../init";

export const paymentsRouter = router({
  receive: shopProcedure
    .input(z.object({ orderId: z.uuid(), payment: paymentInput }))
    .mutation(({ ctx, input }) => receivePayment(ctx.actor, input.orderId, input.payment)),

  void: shopProcedure
    .input(z.object({ id: z.uuid(), reason: reasonSchema }))
    .mutation(({ ctx, input }) => voidPayment(ctx.actor, input.id, input.reason)),
});

import { z } from "zod";
import {
  cancelOrder,
  changeOrderStatus,
  changeOrderStatuses,
  createOrder,
  getOrder,
  getOrderBoard,
  handOverOrder,
  holdOrder,
  listShelves,
  listShopWorkloads,
  quoteOrder,
  releaseOrder,
  searchOrders,
} from "@/modules/orders";
import {
  cancelInput,
  changeStatusesInput,
  changeStatusesResult,
  changeStatusInput,
  createOrderInput,
  handoverInput,
  holdInput,
  orderBoardSchema,
  orderCardSchema,
  orderDetailSchema,
  quoteInput,
  quoteSchema,
  shelfListSchema,
  shopWorkloadSchema,
} from "@/modules/orders/contract";
import { employeeProcedure, router, shopProcedure } from "../init";

const byId = z.object({ id: z.uuid() });

export const ordersRouter = router({
  /** Every branch this person may open, with its work at this moment. */
  shops: employeeProcedure
    .output(shopWorkloadSchema)
    .query(({ ctx }) => listShopWorkloads(ctx.actor)),

  board: shopProcedure.output(orderBoardSchema).query(({ ctx }) => getOrderBoard(ctx.actor)),

  search: shopProcedure
    .input(z.object({ query: z.string().trim().min(1).max(80) }))
    .output(z.array(orderCardSchema))
    .query(({ ctx, input }) => searchOrders(ctx.actor, input.query)),

  detail: shopProcedure
    .input(byId)
    .output(orderDetailSchema)
    .query(({ ctx, input }) => getOrder(ctx.actor, input.id)),

  shelves: shopProcedure.output(shelfListSchema).query(({ ctx }) => listShelves(ctx.actor)),

  quote: shopProcedure
    .input(quoteInput)
    .output(quoteSchema)
    .query(({ ctx, input }) => quoteOrder(ctx.actor, input)),

  create: shopProcedure
    .input(createOrderInput)
    .output(orderDetailSchema)
    .mutation(({ ctx, input }) => createOrder(ctx.actor, input)),

  changeStatus: shopProcedure
    .input(changeStatusInput.extend({ id: z.uuid() }))
    .mutation(({ ctx, input: { id, ...input } }) => changeOrderStatus(ctx.actor, id, input)),

  changeStatuses: shopProcedure
    .input(changeStatusesInput)
    .output(changeStatusesResult)
    .mutation(({ ctx, input }) => changeOrderStatuses(ctx.actor, input)),

  hold: shopProcedure
    .input(holdInput)
    .mutation(({ ctx, input }) => holdOrder(ctx.actor, input.id, input.reason)),

  release: shopProcedure
    .input(byId)
    .mutation(({ ctx, input }) => releaseOrder(ctx.actor, input.id)),

  handOver: shopProcedure
    .input(handoverInput)
    .mutation(({ ctx, input }) => handOverOrder(ctx.actor, input)),

  cancel: shopProcedure
    .input(cancelInput)
    .mutation(({ ctx, input }) => cancelOrder(ctx.actor, input.id, input.reason)),
});

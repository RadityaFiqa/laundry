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
} from "@/modules/orders/contract";
import { employeeProcedure, router } from "../init";

const byId = z.object({ id: z.uuid() });

export const ordersRouter = router({
  board: employeeProcedure.output(orderBoardSchema).query(({ ctx }) => getOrderBoard(ctx.actor)),

  search: employeeProcedure
    .input(z.object({ query: z.string().trim().min(1).max(80) }))
    .output(z.array(orderCardSchema))
    .query(({ ctx, input }) => searchOrders(ctx.actor, input.query)),

  detail: employeeProcedure
    .input(byId)
    .output(orderDetailSchema)
    .query(({ ctx, input }) => getOrder(ctx.actor, input.id)),

  shelves: employeeProcedure.output(shelfListSchema).query(({ ctx }) => listShelves(ctx.actor)),

  quote: employeeProcedure
    .input(quoteInput)
    .output(quoteSchema)
    .query(({ ctx, input }) => quoteOrder(ctx.actor, input)),

  create: employeeProcedure
    .input(createOrderInput)
    .output(orderDetailSchema)
    .mutation(({ ctx, input }) => createOrder(ctx.actor, input)),

  changeStatus: employeeProcedure
    .input(changeStatusInput.extend({ id: z.uuid() }))
    .mutation(({ ctx, input: { id, ...input } }) => changeOrderStatus(ctx.actor, id, input)),

  changeStatuses: employeeProcedure
    .input(changeStatusesInput)
    .output(changeStatusesResult)
    .mutation(({ ctx, input }) => changeOrderStatuses(ctx.actor, input)),

  hold: employeeProcedure
    .input(holdInput)
    .mutation(({ ctx, input }) => holdOrder(ctx.actor, input.id, input.reason)),

  release: employeeProcedure
    .input(byId)
    .mutation(({ ctx, input }) => releaseOrder(ctx.actor, input.id)),

  handOver: employeeProcedure
    .input(handoverInput)
    .mutation(({ ctx, input }) => handOverOrder(ctx.actor, input)),

  cancel: employeeProcedure
    .input(cancelInput)
    .mutation(({ ctx, input }) => cancelOrder(ctx.actor, input.id, input.reason)),
});

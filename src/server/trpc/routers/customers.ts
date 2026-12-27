import { z } from "zod";
import {
  createCustomer,
  getCustomerDetail,
  getReminder,
  listCustomers,
  markReminded,
  searchCustomers,
  updateCustomer,
} from "@/modules/customers";
import {
  createCustomerInput,
  customerDetailSchema,
  customerListSchema,
  customerMatchesSchema,
  customerSchema,
  listCustomersInput,
  reminderSchema,
  updateCustomerInput,
} from "@/modules/customers/contract";
import { employeeProcedure, router } from "../init";

export const customersRouter = router({
  search: employeeProcedure
    .input(z.object({ query: z.string().trim().max(80) }))
    .output(customerMatchesSchema)
    .query(({ ctx, input }) => searchCustomers(ctx.actor, input.query)),

  list: employeeProcedure
    .input(listCustomersInput)
    .output(customerListSchema)
    .query(({ ctx, input }) => listCustomers(ctx.actor, input)),

  detail: employeeProcedure
    .input(z.object({ id: z.uuid() }))
    .output(customerDetailSchema)
    .query(({ ctx, input }) => getCustomerDetail(ctx.actor, input.id)),

  reminder: employeeProcedure
    .input(z.object({ id: z.uuid() }))
    .output(reminderSchema)
    .query(({ ctx, input }) => getReminder(ctx.actor, input.id)),

  markReminded: employeeProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(({ ctx, input }) => markReminded(ctx.actor, input.id)),

  update: employeeProcedure
    .input(updateCustomerInput)
    .output(customerSchema)
    .mutation(({ ctx, input }) => updateCustomer(ctx.actor, input)),

  create: employeeProcedure
    .input(createCustomerInput)
    .output(customerSchema)
    .mutation(({ ctx, input }) => createCustomer(ctx.actor, input)),
});

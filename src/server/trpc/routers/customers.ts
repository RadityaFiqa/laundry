import { z } from "zod";
import {
  createCustomer,
  eraseCustomer,
  getCustomerDetail,
  listCustomers,
  listUsablePackages,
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
  updateCustomerInput,
} from "@/modules/customers/contract";
import { ownedPackageSchema } from "@/modules/packages/contract";
import { router, shopProcedure } from "../init";

export const customersRouter = router({
  search: shopProcedure
    .input(z.object({ query: z.string().trim().max(80) }))
    .output(customerMatchesSchema)
    .query(({ ctx, input }) => searchCustomers(ctx.actor, input.query)),

  list: shopProcedure
    .input(listCustomersInput)
    .output(customerListSchema)
    .query(({ ctx, input }) => listCustomers(ctx.actor, input)),

  detail: shopProcedure
    .input(z.object({ id: z.uuid() }))
    .output(customerDetailSchema)
    .query(({ ctx, input }) => getCustomerDetail(ctx.actor, input.id)),

  update: shopProcedure
    .input(updateCustomerInput)
    .output(customerSchema)
    .mutation(({ ctx, input: { shop: _shop, ...input } }) => updateCustomer(ctx.actor, input)),

  usablePackages: shopProcedure
    .input(z.object({ id: z.uuid() }))
    .output(z.array(ownedPackageSchema))
    .query(({ ctx, input }) => listUsablePackages(ctx.actor, input.id)),

  erase: shopProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(({ ctx, input }) => eraseCustomer(ctx.actor, input.id)),

  create: shopProcedure
    .input(createCustomerInput)
    .output(customerSchema)
    .mutation(({ ctx, input: { shop: _shop, ...input } }) => createCustomer(ctx.actor, input)),
});

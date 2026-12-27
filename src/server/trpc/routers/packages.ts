import { z } from "zod";
import {
  getOwnedPackage,
  listPackageHolders,
  listPackagesForSale,
  savePackage,
} from "@/modules/packages";
import {
  packageDetailSchema,
  packageForSaleSchema,
  packageHoldersSchema,
  packageInput,
} from "@/modules/packages/contract";
import { router, shopProcedure } from "../init";

export const packagesRouter = router({
  forSale: shopProcedure
    .output(z.array(packageForSaleSchema))
    .query(({ ctx }) => listPackagesForSale(ctx.actor)),

  /** Without an id it is new. */
  save: shopProcedure
    .input(z.object({ id: z.uuid().nullable(), package: packageInput }))
    .mutation(({ ctx, input }) => savePackage(ctx.actor, input.id, input.package)),

  holders: shopProcedure
    .output(packageHoldersSchema)
    .query(({ ctx }) => listPackageHolders(ctx.actor)),

  owned: shopProcedure
    .input(z.object({ id: z.uuid() }))
    .output(packageDetailSchema)
    .query(({ ctx, input }) => getOwnedPackage(ctx.actor, input.id)),
});

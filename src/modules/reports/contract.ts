import { z } from "zod";
import { expenseCategorySchema } from "@/modules/expenses/contract";

const bucketSchema = z.object({ from: z.string(), to: z.string(), amount: z.int() });
export type Bucket = z.infer<typeof bucketSchema>;
export const stepSchema = z.enum(["day", "week", "month"]);
export type Step = z.infer<typeof stepSchema>;

const seriesSchema = z.object({ step: stepSchema, buckets: z.array(bucketSchema) });
export type Series = z.infer<typeof seriesSchema>;

export const dashboardSchema = z.object({
  income: z.int(),
  /** The same number of days right before this period. */
  previousIncome: z.int(),
  byMethod: z.object({ cash: z.int(), qris: z.int(), transfer: z.int() }),
  series: seriesSchema,
  newOrders: z.int(),
  /** These describe this moment, not the chosen period. */
  receivable: z.int(),
  attention: z.object({ late: z.int(), held: z.int(), ready: z.int(), feedback: z.int() }),
});
export type Dashboard = z.infer<typeof dashboardSchema>;

/** Every branch of the laundry, with the totals on top. */
export const allShopsSchema = z.object({
  income: z.int(),
  newOrders: z.int(),
  receivable: z.int(),
  expense: z.int(),
  shops: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      income: z.int(),
      newOrders: z.int(),
      attention: z.object({ late: z.int(), held: z.int(), ready: z.int() }),
    }),
  ),
});
export type AllShops = z.infer<typeof allShopsSchema>;

/** Laundry by the kilo has its own line. Everything counted per piece shares one. */
export const incomeGroupSchema = z.object({
  kind: z.enum(["kilo", "piece", "package"]),
  /** Only for kilos. */
  name: z.string().nullable(),
  amount: z.int(),
});
export type IncomeGroup = z.infer<typeof incomeGroupSchema>;

export const reportSchema = z.object({
  income: z.int(),
  expense: z.int(),
  difference: z.int(),
  incomeSeries: seriesSchema,
  expenseSeries: seriesSchema,
  byService: z.array(incomeGroupSchema),
  byCategory: z.array(z.object({ category: expenseCategorySchema, amount: z.int() })),
});
export type Report = z.infer<typeof reportSchema>;

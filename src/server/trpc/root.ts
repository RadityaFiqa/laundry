import { router } from "./init";
import { authRouter } from "./routers/auth";
import { catalogRouter } from "./routers/catalog";
import { customersRouter } from "./routers/customers";
import { employeesRouter } from "./routers/employees";
import { expensesRouter } from "./routers/expenses";
import { feedbackRouter } from "./routers/feedback";
import { ordersRouter } from "./routers/orders";
import { packagesRouter } from "./routers/packages";
import { paymentsRouter } from "./routers/payments";
import { promotionsRouter } from "./routers/promotions";
import { remindersRouter } from "./routers/reminders";
import { reportsRouter } from "./routers/reports";
import { shopsRouter } from "./routers/shops";
import { suppliesRouter } from "./routers/supplies";

export const appRouter = router({
  auth: authRouter,
  catalog: catalogRouter,
  customers: customersRouter,
  employees: employeesRouter,
  expenses: expensesRouter,
  feedback: feedbackRouter,
  reminders: remindersRouter,
  reports: reportsRouter,
  supplies: suppliesRouter,
  orders: ordersRouter,
  packages: packagesRouter,
  payments: paymentsRouter,
  promotions: promotionsRouter,
  shops: shopsRouter,
});
export type AppRouter = typeof appRouter;

DROP VIEW "public"."customer_package_balances";--> statement-breakpoint
DROP VIEW "public"."supply_levels";--> statement-breakpoint
ALTER TABLE "expenses" ADD COLUMN "void_reason" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "cancelled_by" uuid;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "void_reason" text;--> statement-breakpoint
ALTER TABLE "shop" ADD COLUMN "message_saved" text;--> statement-breakpoint
ALTER TABLE "shop" ADD COLUMN "message_ready" text;--> statement-breakpoint
ALTER TABLE "shop" ADD COLUMN "message_completed" text;--> statement-breakpoint
ALTER TABLE "shop" ADD COLUMN "shelves" text[] DEFAULT '{A1,A2,A3,A4,B1,B2,B3,B4}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_cancelled_by_employees_id_fk" FOREIGN KEY ("cancelled_by") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE VIEW "public"."customer_package_balances" AS (SELECT c.id AS customer_package_id, c.customer_id, c.expires_at, c.quantity - COALESCE(sum(u.quantity), 0::numeric) AS remaining FROM customer_packages c JOIN order_items i ON i.id = c.order_item_id JOIN orders seller ON seller.id = i.order_id AND seller.cancelled_at IS NULL LEFT JOIN (SELECT pu.customer_package_id, pu.quantity FROM package_usages pu JOIN orders o ON o.id = pu.order_id WHERE o.cancelled_at IS NULL) u ON u.customer_package_id = c.id GROUP BY c.id);--> statement-breakpoint
CREATE VIEW "public"."supply_levels" AS (SELECT s.id AS supply_id, COALESCE(sum(m.quantity), 0::numeric) AS on_hand, COALESCE(sum(m.quantity), 0::numeric) <= s.low_stock_threshold AS is_low FROM supplies s LEFT JOIN (SELECT sm.supply_id, sm.quantity FROM supply_movements sm LEFT JOIN expenses e ON e.id = sm.expense_id WHERE e.voided_at IS NULL) m ON m.supply_id = s.id GROUP BY s.id);
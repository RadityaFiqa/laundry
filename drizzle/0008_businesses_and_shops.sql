CREATE TABLE "businesses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"join_code" text NOT NULL,
	"registration_open" boolean DEFAULT true NOT NULL,
	"suspended_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "businesses_join_code_key" UNIQUE("join_code")
);--> statement-breakpoint
CREATE TABLE "customer_reminders" (
	"id" uuid PRIMARY KEY NOT NULL,
	"shop_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"opened_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customer_reminders_shop_id_id_key" UNIQUE("shop_id","id")
);--> statement-breakpoint
CREATE TABLE "employee_shops" (
	"business_id" uuid NOT NULL,
	"employee_id" uuid NOT NULL,
	"shop_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "employee_shops_pkey" PRIMARY KEY("employee_id","shop_id")
);--> statement-breakpoint
CREATE TABLE "password_resets" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"employee_id" uuid NOT NULL,
	"created_by" uuid,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "shop_opening_hours" (
	"shop_id" uuid NOT NULL,
	"weekday" smallint NOT NULL,
	"opens_at" time NOT NULL,
	"closes_at" time NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shop_opening_hours_pkey" PRIMARY KEY("shop_id","weekday"),
	CONSTRAINT "shop_opening_hours_weekday_check" CHECK (weekday BETWEEN 1 AND 7),
	CONSTRAINT "shop_opening_hours_check" CHECK (closes_at > opens_at)
);--> statement-breakpoint
CREATE TABLE "shop_services" (
	"business_id" uuid NOT NULL,
	"shop_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	"price" integer NOT NULL,
	"turnaround_days" smallint NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shop_services_pkey" PRIMARY KEY("shop_id","service_id"),
	CONSTRAINT "shop_services_price_check" CHECK (price >= 0),
	CONSTRAINT "shop_services_turnaround_days_check" CHECK (turnaround_days >= 0)
);--> statement-breakpoint
CREATE TABLE "shops" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"business_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"address" text,
	"whatsapp" text NOT NULL,
	"time_zone" text DEFAULT 'Asia/Jakarta' NOT NULL,
	"google_review_url" text,
	"feedback_voucher_enabled" boolean DEFAULT false NOT NULL,
	"feedback_voucher_amount" integer,
	"feedback_voucher_valid_days" smallint,
	"inactive_after_days" smallint DEFAULT 60 NOT NULL,
	"reminder_cooldown_days" smallint DEFAULT 30 NOT NULL,
	"reminder_message" text,
	"reminder_voucher_enabled" boolean DEFAULT false NOT NULL,
	"reminder_voucher_amount" integer DEFAULT 10000,
	"reminder_voucher_valid_days" smallint DEFAULT 30,
	"message_saved" text,
	"message_ready" text,
	"message_completed" text,
	"shelves" text[] DEFAULT '{A1,A2,A3,A4,B1,B2,B3,B4}'::text[] NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shops_code_key" UNIQUE("code"),
	CONSTRAINT "shops_business_id_id_key" UNIQUE("business_id","id"),
	CONSTRAINT "shops_business_id_name_key" UNIQUE("business_id","name"),
	CONSTRAINT "shops_inactive_after_days_check" CHECK (inactive_after_days > 0),
	CONSTRAINT "shops_reminder_cooldown_days_check" CHECK (reminder_cooldown_days > 0),
	CONSTRAINT "shops_reminder_voucher_amount_check" CHECK (reminder_voucher_amount > 0),
	CONSTRAINT "shops_reminder_voucher_valid_days_check" CHECK (reminder_voucher_valid_days > 0),
	CONSTRAINT "shops_reminder_voucher_check" CHECK ((NOT reminder_voucher_enabled) OR ((reminder_voucher_amount IS NOT NULL) AND (reminder_voucher_valid_days IS NOT NULL))),
	CONSTRAINT "shops_feedback_voucher_amount_check" CHECK (feedback_voucher_amount > 0),
	CONSTRAINT "shops_feedback_voucher_valid_days_check" CHECK (feedback_voucher_valid_days > 0),
	CONSTRAINT "shops_check" CHECK ((NOT feedback_voucher_enabled) OR ((feedback_voucher_amount IS NOT NULL) AND (feedback_voucher_valid_days IS NOT NULL)))
);--> statement-breakpoint
DROP VIEW "public"."customer_package_balances";--> statement-breakpoint
DROP VIEW "public"."order_balances";--> statement-breakpoint
DROP VIEW "public"."supply_levels";--> statement-breakpoint
ALTER TABLE "customers" DROP CONSTRAINT "customers_whatsapp_key";--> statement-breakpoint
ALTER TABLE "orders" DROP CONSTRAINT "orders_order_date_daily_number_key";--> statement-breakpoint
ALTER TABLE "supplies" DROP CONSTRAINT "supplies_name_key";--> statement-breakpoint
ALTER TABLE "vouchers" DROP CONSTRAINT "vouchers_customer_id_key";--> statement-breakpoint
ALTER TABLE "customer_packages" DROP CONSTRAINT "customer_packages_customer_id_fkey";--> statement-breakpoint
ALTER TABLE "customer_packages" DROP CONSTRAINT "customer_packages_package_id_fkey";--> statement-breakpoint
ALTER TABLE "customer_packages" DROP CONSTRAINT "customer_packages_order_item_id_fkey";--> statement-breakpoint
ALTER TABLE "feedback" DROP CONSTRAINT "feedback_order_id_fkey";--> statement-breakpoint
ALTER TABLE "order_items" DROP CONSTRAINT "order_items_order_id_fkey";--> statement-breakpoint
ALTER TABLE "order_items" DROP CONSTRAINT "order_items_service_id_fkey";--> statement-breakpoint
ALTER TABLE "order_items" DROP CONSTRAINT "order_items_package_id_fkey";--> statement-breakpoint
ALTER TABLE "order_status_events" DROP CONSTRAINT "order_status_events_order_id_fkey";--> statement-breakpoint
ALTER TABLE "orders" DROP CONSTRAINT "orders_customer_id_fkey";--> statement-breakpoint
ALTER TABLE "orders" DROP CONSTRAINT "orders_promotion_id_fkey";--> statement-breakpoint
ALTER TABLE "package_usages" DROP CONSTRAINT "package_usages_customer_package_id_fkey";--> statement-breakpoint
ALTER TABLE "package_usages" DROP CONSTRAINT "package_usages_order_id_fkey";--> statement-breakpoint
ALTER TABLE "packages" DROP CONSTRAINT "packages_service_id_fkey";--> statement-breakpoint
ALTER TABLE "payments" DROP CONSTRAINT "payments_order_id_fkey";--> statement-breakpoint
ALTER TABLE "promotions" DROP CONSTRAINT "promotions_service_id_fkey";--> statement-breakpoint
ALTER TABLE "supply_movements" DROP CONSTRAINT "supply_movements_supply_id_fkey";--> statement-breakpoint
ALTER TABLE "supply_movements" DROP CONSTRAINT "supply_movements_expense_id_fkey";--> statement-breakpoint
ALTER TABLE "vouchers" DROP CONSTRAINT "vouchers_customer_id_fkey";--> statement-breakpoint
ALTER TABLE "vouchers" DROP CONSTRAINT "vouchers_feedback_id_fkey";--> statement-breakpoint
ALTER TABLE "vouchers" DROP CONSTRAINT "vouchers_redeemed_order_id_fkey";--> statement-breakpoint
DROP INDEX "customer_packages_customer_idx";--> statement-breakpoint
DROP INDEX "expenses_spent_on_idx";--> statement-breakpoint
DROP INDEX "feedback_follow_up_idx";--> statement-breakpoint
DROP INDEX "order_items_order_idx";--> statement-breakpoint
DROP INDEX "order_status_events_order_idx";--> statement-breakpoint
DROP INDEX "orders_active_idx";--> statement-breakpoint
DROP INDEX "orders_customer_idx";--> statement-breakpoint
DROP INDEX "package_usages_order_idx";--> statement-breakpoint
DROP INDEX "payments_order_idx";--> statement-breakpoint
DROP INDEX "payments_paid_at_idx";--> statement-breakpoint
DROP INDEX "recovery_codes_employee_idx";--> statement-breakpoint
DROP INDEX "sessions_employee_idx";--> statement-breakpoint
DROP INDEX "supply_movements_supply_idx";--> statement-breakpoint
DROP INDEX "vouchers_available_idx";--> statement-breakpoint
ALTER TABLE "daily_order_counters" DROP CONSTRAINT "daily_order_counters_pkey";--> statement-breakpoint
-- The one shop of phase 1 becomes a business with one branch, and everything becomes theirs.
-- Each column is filled first and required afterwards. Order ids, numbers, tracking codes, and
-- vouchers keep their values, so printed labels and links that customers have still work.
do $$
declare
  the_business uuid;
  the_shop uuid;
  t text;
begin
  if exists (select 1 from shop) or exists (select 1 from employees) then
    insert into businesses (name, join_code)
      values (coalesce((select name from shop), 'LaundryKu'),
              left(replace(gen_random_uuid()::text, '-', ''), 12))
      returning id into the_business;
    insert into shops (business_id, code, name, address, whatsapp, time_zone, google_review_url,
        feedback_voucher_enabled, feedback_voucher_amount, feedback_voucher_valid_days,
        message_saved, message_ready, message_completed, shelves, created_at)
      select the_business, left(replace(gen_random_uuid()::text, '-', ''), 6), name, address,
        whatsapp, time_zone, google_review_url, feedback_voucher_enabled, feedback_voucher_amount,
        feedback_voucher_valid_days, message_saved, message_ready, message_completed, shelves,
        created_at
      from shop returning id into the_shop;
    if the_shop is null then
      insert into shops (business_id, code, name, whatsapp)
        values (the_business, left(replace(gen_random_uuid()::text, '-', ''), 6), 'LaundryKu', '6280000000000')
        returning id into the_shop;
    end if;
    -- "Setiap hari, 08.00 - 20.00": the first two times, every day unless the text says otherwise.
    insert into shop_opening_hours (shop_id, weekday, opens_at, closes_at)
      select the_shop, d,
        case when h.opens < h.closes then h.opens else time '08:00' end,
        case when h.opens < h.closes then h.closes else time '20:00' end
      from generate_series(1, 7) d
      left join (
        select m[1]::time as opens, m[2]::time as closes, opening_hours
        from (select opening_hours, regexp_match(replace(opening_hours, '.', ':'),
                '((?:[01]?[0-9]|2[0-3]):[0-5][0-9]).*?((?:[01]?[0-9]|2[0-3]):[0-5][0-9])') as m
              from shop) found
      ) h on true
      where d <> 7 or coalesce(h.opening_hours !~* '(senin.*sabtu|minggu\s*(tutup|libur))', true);
  end if;
  foreach t in array array['customer_packages', 'customers', 'daily_order_counters', 'expenses', 'feedback', 'order_items', 'order_status_events', 'orders', 'package_usages', 'packages', 'payments', 'promotions', 'supplies', 'supply_movements', 'vouchers'] loop
    execute format('alter table %I add column shop_id uuid default %L', t, the_shop);
    execute format('alter table %I alter column shop_id set not null, alter column shop_id drop default', t);
  end loop;
  foreach t in array array['activity_logs', 'employees', 'services'] loop
    execute format('alter table %I add column business_id uuid default %L', t, the_business);
    execute format('alter table %I alter column business_id set not null, alter column business_id drop default', t);
  end loop;
end $$;--> statement-breakpoint
ALTER TABLE "customers" ALTER COLUMN "whatsapp" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "feedback" ALTER COLUMN "topics" SET DEFAULT '{}'::text[];--> statement-breakpoint
ALTER TABLE "vouchers" ALTER COLUMN "feedback_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "activity_logs" ADD COLUMN "shop_id" uuid;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "accepts_reminders" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "anonymized_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "password_changed_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "last_login_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "approved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "id" uuid DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "user_agent" text;--> statement-breakpoint
ALTER TABLE "vouchers" ADD COLUMN "reminder_id" uuid;--> statement-breakpoint
-- What the old tables knew, in its new place. The change log records people, not this move.
alter table employees disable trigger user;--> statement-breakpoint
update employees set approved_at = created_at, password_changed_at = created_at,
  last_login_at = (select max(created_at) from sessions where employee_id = employees.id);--> statement-breakpoint
alter table employees enable trigger user;--> statement-breakpoint
alter table activity_logs disable trigger user;--> statement-breakpoint
update activity_logs set shop_id = (select id from shops);--> statement-breakpoint
alter table activity_logs enable trigger user;--> statement-breakpoint
insert into employee_shops (business_id, employee_id, shop_id)
  select e.business_id, e.id, s.id from employees e join shops s on s.business_id = e.business_id;--> statement-breakpoint
insert into shop_services (business_id, shop_id, service_id, price, turnaround_days, is_active, created_at)
  select s.business_id, s.id, v.id, v.price, v.turnaround_days, v.is_active, v.created_at
  from services v join shops s on s.business_id = v.business_id;--> statement-breakpoint
alter table services disable trigger user;--> statement-breakpoint
-- Active now means offered by at least one branch, and each branch decides that for itself.
update services set is_active = true;--> statement-breakpoint
alter table services enable trigger user;--> statement-breakpoint
insert into customer_reminders (id, shop_id, customer_id, opened_at, opened_by)
  select gen_random_uuid(), c.shop_id, c.id, c.reminded_at,
    (select e.id from change_logs l join employees e on e.id = l.changed_by
      where l.table_name = 'customers' and l.row_id = c.id::text and 'reminded_at' = any(l.changed_columns)
      order by l.id desc limit 1)
  from customers c where c.reminded_at is not null;--> statement-breakpoint
DROP TABLE "shop" CASCADE;--> statement-breakpoint
ALTER TABLE "customers" DROP COLUMN "reminded_at";--> statement-breakpoint
ALTER TABLE "services" DROP COLUMN "price";--> statement-breakpoint
ALTER TABLE "services" DROP COLUMN "turnaround_days";--> statement-breakpoint
ALTER TABLE "daily_order_counters" ADD CONSTRAINT "daily_order_counters_pkey" PRIMARY KEY("shop_id","order_date");--> statement-breakpoint
ALTER TABLE "customer_packages" ADD CONSTRAINT "customer_packages_shop_id_id_key" UNIQUE("shop_id","id");--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_shop_id_id_key" UNIQUE("shop_id","id");--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_shop_id_whatsapp_key" UNIQUE("shop_id","whatsapp");--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_business_id_id_key" UNIQUE("business_id","id");--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_shop_id_id_key" UNIQUE("shop_id","id");--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_shop_id_id_key" UNIQUE("shop_id","id");--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_shop_id_id_key" UNIQUE("shop_id","id");--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_shop_id_id_key" UNIQUE("shop_id","id");--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_shop_id_order_date_daily_number_key" UNIQUE("shop_id","order_date","daily_number");--> statement-breakpoint
ALTER TABLE "packages" ADD CONSTRAINT "packages_shop_id_id_key" UNIQUE("shop_id","id");--> statement-breakpoint
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_shop_id_id_key" UNIQUE("shop_id","id");--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_business_id_id_key" UNIQUE("business_id","id");--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_id_key" UNIQUE("id");--> statement-breakpoint
ALTER TABLE "supplies" ADD CONSTRAINT "supplies_shop_id_id_key" UNIQUE("shop_id","id");--> statement-breakpoint
ALTER TABLE "supplies" ADD CONSTRAINT "supplies_shop_id_name_key" UNIQUE("shop_id","name");--> statement-breakpoint
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_reminder_id_key" UNIQUE("reminder_id");--> statement-breakpoint
ALTER TABLE "customer_reminders" ADD CONSTRAINT "customer_reminders_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_reminders" ADD CONSTRAINT "customer_reminders_opened_by_employees_id_fk" FOREIGN KEY ("opened_by") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_reminders" ADD CONSTRAINT "customer_reminders_customer_id_fkey" FOREIGN KEY ("shop_id","customer_id") REFERENCES "public"."customers"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_shops" ADD CONSTRAINT "employee_shops_employee_id_fkey" FOREIGN KEY ("business_id","employee_id") REFERENCES "public"."employees"("business_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_shops" ADD CONSTRAINT "employee_shops_shop_id_fkey" FOREIGN KEY ("business_id","shop_id") REFERENCES "public"."shops"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_resets" ADD CONSTRAINT "password_resets_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_resets" ADD CONSTRAINT "password_resets_created_by_employees_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_opening_hours" ADD CONSTRAINT "shop_opening_hours_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_services" ADD CONSTRAINT "shop_services_shop_id_fkey" FOREIGN KEY ("business_id","shop_id") REFERENCES "public"."shops"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_services" ADD CONSTRAINT "shop_services_service_id_fkey" FOREIGN KEY ("business_id","service_id") REFERENCES "public"."services"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shops" ADD CONSTRAINT "shops_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_packages" ADD CONSTRAINT "customer_packages_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_packages" ADD CONSTRAINT "customer_packages_customer_id_fkey" FOREIGN KEY ("shop_id","customer_id") REFERENCES "public"."customers"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_packages" ADD CONSTRAINT "customer_packages_package_id_fkey" FOREIGN KEY ("shop_id","package_id") REFERENCES "public"."packages"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_packages" ADD CONSTRAINT "customer_packages_order_item_id_fkey" FOREIGN KEY ("shop_id","order_item_id") REFERENCES "public"."order_items"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_order_counters" ADD CONSTRAINT "daily_order_counters_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_order_id_fkey" FOREIGN KEY ("shop_id","order_id") REFERENCES "public"."orders"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("shop_id","order_id") REFERENCES "public"."orders"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_service_id_fkey" FOREIGN KEY ("shop_id","service_id") REFERENCES "public"."shop_services"("shop_id","service_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_package_id_fkey" FOREIGN KEY ("shop_id","package_id") REFERENCES "public"."packages"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_status_events" ADD CONSTRAINT "order_status_events_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_status_events" ADD CONSTRAINT "order_status_events_order_id_fkey" FOREIGN KEY ("shop_id","order_id") REFERENCES "public"."orders"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_fkey" FOREIGN KEY ("shop_id","customer_id") REFERENCES "public"."customers"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_promotion_id_fkey" FOREIGN KEY ("shop_id","promotion_id") REFERENCES "public"."promotions"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "package_usages" ADD CONSTRAINT "package_usages_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "package_usages" ADD CONSTRAINT "package_usages_customer_package_id_fkey" FOREIGN KEY ("shop_id","customer_package_id") REFERENCES "public"."customer_packages"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "package_usages" ADD CONSTRAINT "package_usages_order_id_fkey" FOREIGN KEY ("shop_id","order_id") REFERENCES "public"."orders"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "packages" ADD CONSTRAINT "packages_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "packages" ADD CONSTRAINT "packages_service_id_fkey" FOREIGN KEY ("shop_id","service_id") REFERENCES "public"."shop_services"("shop_id","service_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_fkey" FOREIGN KEY ("shop_id","order_id") REFERENCES "public"."orders"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_service_id_fkey" FOREIGN KEY ("shop_id","service_id") REFERENCES "public"."shop_services"("shop_id","service_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplies" ADD CONSTRAINT "supplies_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supply_movements" ADD CONSTRAINT "supply_movements_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supply_movements" ADD CONSTRAINT "supply_movements_supply_id_fkey" FOREIGN KEY ("shop_id","supply_id") REFERENCES "public"."supplies"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supply_movements" ADD CONSTRAINT "supply_movements_expense_id_fkey" FOREIGN KEY ("shop_id","expense_id") REFERENCES "public"."expenses"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_reminder_id_fkey" FOREIGN KEY ("shop_id","reminder_id") REFERENCES "public"."customer_reminders"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_customer_id_fkey" FOREIGN KEY ("shop_id","customer_id") REFERENCES "public"."customers"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_feedback_id_fkey" FOREIGN KEY ("shop_id","feedback_id") REFERENCES "public"."feedback"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_redeemed_order_id_fkey" FOREIGN KEY ("shop_id","redeemed_order_id") REFERENCES "public"."orders"("shop_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "customer_reminders_shop_idx" ON "customer_reminders" USING btree ("shop_id","opened_at");--> statement-breakpoint
CREATE INDEX "customer_reminders_customer_idx" ON "customer_reminders" USING btree ("customer_id","opened_at");--> statement-breakpoint
CREATE INDEX "password_resets_employee_idx" ON "password_resets" USING btree ("employee_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "vouchers_feedback_once_key" ON "vouchers" USING btree ("customer_id") WHERE (feedback_id IS NOT NULL);--> statement-breakpoint
CREATE INDEX "customer_packages_customer_idx" ON "customer_packages" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "expenses_spent_on_idx" ON "expenses" USING btree ("shop_id","spent_on");--> statement-breakpoint
CREATE INDEX "feedback_follow_up_idx" ON "feedback" USING btree ("submitted_at") WHERE ((rating <= 2) AND (resolved_at IS NULL));--> statement-breakpoint
CREATE INDEX "order_items_order_idx" ON "order_items" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_status_events_order_idx" ON "order_status_events" USING btree ("order_id","occurred_at");--> statement-breakpoint
CREATE INDEX "orders_active_idx" ON "orders" USING btree ("shop_id","status","due_at") WHERE ((status <> 'completed'::order_status) AND (cancelled_at IS NULL));--> statement-breakpoint
CREATE INDEX "orders_customer_idx" ON "orders" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "package_usages_order_idx" ON "package_usages" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "payments_order_idx" ON "payments" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "payments_paid_at_idx" ON "payments" USING btree ("shop_id","paid_at");--> statement-breakpoint
CREATE INDEX "recovery_codes_employee_idx" ON "recovery_codes" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "sessions_employee_idx" ON "sessions" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "supply_movements_supply_idx" ON "supply_movements" USING btree ("supply_id");--> statement-breakpoint
CREATE INDEX "vouchers_available_idx" ON "vouchers" USING btree ("customer_id","expires_at") WHERE (redeemed_order_id IS NULL);--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_anonymized_check" CHECK ((anonymized_at IS NULL) = (whatsapp IS NOT NULL));--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_erased_check" CHECK ((anonymized_at IS NULL) OR ((notes IS NULL) AND (NOT accepts_reminders)));--> statement-breakpoint
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_source_check" CHECK (num_nonnulls(feedback_id, reminder_id) = 1);--> statement-breakpoint
CREATE VIEW "public"."customer_activity" AS (SELECT c.shop_id, c.id AS customer_id, count(o.id)::integer AS order_count, max(o.order_date) AS last_order_date, COALESCE(bool_or(o.status <> 'completed'::order_status), false) AS has_open_order, COALESCE(sum(b.paid), 0)::bigint AS total_paid FROM customers c LEFT JOIN orders o ON o.customer_id = c.id AND o.cancelled_at IS NULL LEFT JOIN ( SELECT payments.order_id, sum(payments.amount) AS paid FROM payments WHERE payments.voided_at IS NULL GROUP BY payments.order_id) b ON b.order_id = o.id GROUP BY c.id);--> statement-breakpoint
CREATE VIEW "public"."customer_package_balances" AS (SELECT c.shop_id, c.id AS customer_package_id, c.customer_id, c.expires_at, c.quantity - COALESCE(sum(u.quantity) FILTER (WHERE o.cancelled_at IS NULL), 0::numeric) AS remaining FROM customer_packages c JOIN order_items i ON i.id = c.order_item_id JOIN orders sold ON sold.id = i.order_id AND sold.cancelled_at IS NULL LEFT JOIN package_usages u ON u.customer_package_id = c.id LEFT JOIN orders o ON o.id = u.order_id GROUP BY c.id);--> statement-breakpoint
CREATE VIEW "public"."order_balances" AS (SELECT o.shop_id, o.id AS order_id, i.subtotal, o.discount_amount, COALESCE(u.covered, 0) AS package_covered, i.subtotal - o.discount_amount - COALESCE(u.covered, 0) AS total, COALESCE(p.paid, 0) AS paid, i.subtotal - o.discount_amount - COALESCE(u.covered, 0) - COALESCE(p.paid, 0) AS balance_due FROM orders o JOIN ( SELECT order_items.order_id, sum(order_items.subtotal)::integer AS subtotal FROM order_items GROUP BY order_items.order_id) i ON i.order_id = o.id LEFT JOIN ( SELECT package_usages.order_id, sum(package_usages.covered_amount)::integer AS covered FROM package_usages GROUP BY package_usages.order_id) u ON u.order_id = o.id LEFT JOIN ( SELECT payments.order_id, sum(payments.amount)::integer AS paid FROM payments WHERE payments.voided_at IS NULL GROUP BY payments.order_id) p ON p.order_id = o.id);--> statement-breakpoint
CREATE VIEW "public"."supply_levels" AS (SELECT s.shop_id, s.id AS supply_id, COALESCE(sum(m.quantity), 0::numeric) AS on_hand, COALESCE(sum(m.quantity), 0::numeric) <= s.low_stock_threshold AS is_low FROM supplies s LEFT JOIN (SELECT sm.supply_id, sm.quantity FROM supply_movements sm LEFT JOIN expenses e ON e.id = sm.expense_id WHERE e.voided_at IS NULL) m ON m.supply_id = s.id GROUP BY s.id);--> statement-breakpoint
create or replace function mask_row(table_name text, row_data jsonb) returns jsonb language sql immutable as $$
  select coalesce(jsonb_object_agg(e.key, case
      when jsonb_typeof(e.value) = 'null' then e.value
      when e.key in ('password_hash', 'totp_secret_encrypted', 'totp_pending_secret_encrypted',
                     'token_hash', 'code_hash', 'tracking_code', 'join_code') then '"***"'::jsonb
      when table_name = 'customers' and e.key in ('name', 'whatsapp', 'notes') then '"***"'::jsonb
      when table_name = 'employees' and e.key in ('name', 'email') then '"***"'::jsonb
      when table_name = 'orders' and e.key = 'notes' then '"***"'::jsonb
      when table_name = 'feedback' and e.key = 'comment' then '"***"'::jsonb
      else e.value end), '{}'::jsonb)
  from jsonb_each(row_data) e
$$;--> statement-breakpoint
create or replace function log_change() returns trigger language plpgsql as $$
declare
  old_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  new_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  columns text[];
  any_row jsonb := coalesce(to_jsonb(new), to_jsonb(old));
begin
  if tg_op = 'UPDATE' then
    select array_agg(n.key order by n.key) into columns
      from jsonb_each(new_row) n
      where n.key <> 'updated_at' and n.value is distinct from old_row -> n.key;
    if columns is null then return null; end if;
    old_row := (select jsonb_object_agg(e.key, e.value) from jsonb_each(old_row) e where e.key = any(columns));
    new_row := (select jsonb_object_agg(e.key, e.value) from jsonb_each(new_row) e where e.key = any(columns));
  end if;
  insert into change_logs (table_name, row_id, operation, changed_columns, before, after, changed_by)
  values (
    tg_table_name,
    coalesce(any_row ->> 'id', concat_ws(':', any_row ->> 'shop_id', any_row ->> 'employee_id',
      any_row ->> 'service_id', any_row ->> 'weekday', any_row ->> 'order_date')),
    lower(tg_op), columns,
    case when old_row is not null then mask_row(tg_table_name, old_row) end,
    case when new_row is not null then mask_row(tg_table_name, new_row) end,
    nullif(current_setting('app.actor_id', true), '')::uuid
  );
  return null;
end $$;--> statement-breakpoint
do $$
declare t text;
begin
  foreach t in array array['businesses', 'shops', 'employee_shops', 'password_resets',
                           'shop_opening_hours', 'shop_services', 'customer_reminders'] loop
    execute format('create trigger set_updated_at before update on %I for each row execute function set_updated_at()', t);
    execute format('create trigger log_change after insert or update or delete on %I for each row execute function log_change()', t);
  end loop;
end $$;

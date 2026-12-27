-- POS Laundry schema, PostgreSQL 16 or later.
-- Money is stored as whole rupiah. Set shop.time_zone to the shop's location.

create type employee_role as enum ('owner', 'cashier', 'operator');
create type service_unit as enum ('kg', 'piece', 'pair', 'package');
create type expense_category as enum
  ('supplies', 'utilities', 'salary', 'rent', 'maintenance', 'other');
create type supply_movement_kind as enum ('purchase', 'usage', 'adjustment');
create type payment_method as enum ('cash', 'qris', 'transfer');
create type order_status as enum
  ('received', 'washing', 'drying', 'ironing', 'packing', 'ready', 'completed');

create table shop (
  id smallint primary key default 1 check (id = 1),
  name text not null, address text, whatsapp text not null, opening_hours text,
  time_zone text not null default 'Asia/Makassar',
  google_review_url text,
  feedback_voucher_enabled boolean not null default false,
  feedback_voucher_amount integer check (feedback_voucher_amount > 0),
  feedback_voucher_valid_days smallint check (feedback_voucher_valid_days > 0),
  check (not feedback_voucher_enabled
         or (feedback_voucher_amount is not null and feedback_voucher_valid_days is not null))
);

create table employees (
  id uuid primary key default gen_random_uuid(),
  name text not null, role employee_role not null,
  email text not null check (email = lower(email)) unique,
  password_hash text not null,
  totp_secret_encrypted bytea, totp_enabled_at timestamptz,
  totp_last_step bigint,  -- last accepted 30-second step, a code works only once
  failed_login_attempts smallint not null default 0, locked_until timestamptz,
  is_active boolean not null default true,
  check (totp_enabled_at is null or totp_secret_encrypted is not null)
);

create table recovery_codes (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees,
  code_hash text not null unique,
  used_at timestamptz
);
create index recovery_codes_employee_idx on recovery_codes (employee_id);

create table sessions (
  token_hash text primary key,
  employee_id uuid not null references employees,
  two_factor_verified_at timestamptz,  -- null: password accepted, code still pending
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_employee_idx on sessions (employee_id);

create table customers (
  id uuid primary key default gen_random_uuid(),
  name text not null, whatsapp text not null unique, notes text
);

create table services (
  id uuid primary key default gen_random_uuid(),
  name text not null, unit service_unit not null,
  price integer not null check (price >= 0),
  turnaround_days smallint not null check (turnaround_days >= 0),
  is_active boolean not null default true
);

create table promotions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  percent_off smallint check (percent_off between 1 and 100),
  amount_off integer check (amount_off > 0),
  min_subtotal integer not null default 0 check (min_subtotal >= 0),
  service_id uuid references services,  -- null: applies to the whole order
  starts_on date not null, ends_on date,
  is_active boolean not null default true,
  show_on_tracking boolean not null default true,  -- listed on the customer tracking page
  check (num_nonnulls(percent_off, amount_off) = 1),
  check (ends_on is null or ends_on >= starts_on)
);

-- Prepaid packages for sale, for example 20 kg of wash and iron.
create table packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  service_id uuid not null references services,
  quantity numeric(6,1) not null check (quantity > 0),
  price integer not null check (price >= 0),
  valid_days smallint not null check (valid_days > 0),
  is_active boolean not null default true,
  show_on_tracking boolean not null default true
);

-- Next order number, run inside the create-order transaction:
--   insert into daily_order_counters values ($order_date, 1)
--   on conflict (order_date)
--   do update set last_number = daily_order_counters.last_number + 1
--   returning last_number;
create table daily_order_counters (
  order_date date primary key,
  last_number integer not null
);

create table orders (
  id uuid primary key,  -- generated on the phone, prevents duplicate orders
  order_date date not null, daily_number integer not null,
  tracking_code text not null unique check (length(tracking_code) >= 22),
  customer_id uuid not null references customers,
  status order_status not null default 'received',
  received_at timestamptz not null default now(),
  due_at timestamptz not null,
  bag_count smallint not null default 1 check (bag_count > 0),
  shelf text, notes text,
  hold_reason text,
  cancelled_at timestamptz, cancel_reason text,
  promotion_id uuid references promotions,
  discount_amount integer not null default 0 check (discount_amount >= 0),
  completed_at timestamptz,
  created_by uuid not null references employees,
  unique (order_date, daily_number),
  check ((cancelled_at is null) = (cancel_reason is null)),
  check ((status = 'completed') = (completed_at is not null))
);
create index orders_active_idx on orders (status, due_at)
  where status <> 'completed' and cancelled_at is null;
create index orders_customer_idx on orders (customer_id);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders,
  service_id uuid references services,
  package_id uuid references packages,  -- set when the line sells a package
  item_name text not null, unit service_unit not null,
  unit_price integer not null check (unit_price >= 0),
  quantity numeric(6,1) not null check (quantity > 0),
  subtotal integer generated always as (round(unit_price * quantity)::integer) stored,
  check (unit = 'kg' or quantity = trunc(quantity)),
  check (num_nonnulls(service_id, package_id) = 1),
  check ((unit = 'package') = (package_id is not null))
);
create index order_items_order_idx on order_items (order_id);

create table payments (
  id uuid primary key,  -- generated on the phone, prevents duplicate payments
  order_id uuid not null references orders,
  amount integer not null check (amount > 0),
  method payment_method not null,
  paid_at timestamptz not null default now(),
  received_by uuid not null references employees,
  voided_at timestamptz, voided_by uuid references employees
);
create index payments_order_idx on payments (order_id);
create index payments_paid_at_idx on payments (paid_at);

-- A package a customer owns, created when the selling order is paid.
create table customer_packages (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers,
  package_id uuid not null references packages,
  order_item_id uuid not null unique references order_items,
  quantity numeric(6,1) not null check (quantity > 0),
  expires_at timestamptz not null
);
create index customer_packages_customer_idx on customer_packages (customer_id);

create table package_usages (
  id uuid primary key default gen_random_uuid(),
  customer_package_id uuid not null references customer_packages,
  order_id uuid not null references orders,
  quantity numeric(6,1) not null check (quantity > 0),
  covered_amount integer not null check (covered_amount >= 0),
  unique (customer_package_id, order_id)
);
create index package_usages_order_idx on package_usages (order_id);

create table order_status_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references orders,
  status order_status not null,
  occurred_at timestamptz not null default now(),
  changed_by uuid not null references employees
);
create index order_status_events_order_idx on order_status_events (order_id, occurred_at);

-- One feedback per completed order, submitted from the public tracking link.
create table feedback (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders,
  rating smallint not null check (rating between 1 and 5),
  topics text[] not null default '{}'
    check (topics <@ array['cleanliness', 'scent', 'punctuality', 'service']),
  comment text check (length(comment) <= 1000),
  submitted_at timestamptz not null default now(),
  resolved_at timestamptz, resolved_by uuid references employees
);
create index feedback_follow_up_idx on feedback (submitted_at)
  where rating <= 2 and resolved_at is null;

-- Issued for any rating. Never tied to a Google review.
create table vouchers (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers,
  feedback_id uuid not null unique references feedback,
  amount integer not null check (amount > 0),
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null check (expires_at > issued_at),
  redeemed_order_id uuid unique references orders,
  redeemed_at timestamptz,
  check ((redeemed_order_id is null) = (redeemed_at is null))
);
create index vouchers_available_idx on vouchers (customer_id, expires_at)
  where redeemed_order_id is null;

create table expenses (
  id uuid primary key,  -- generated on the phone, prevents duplicate entries
  spent_on date not null,
  category expense_category not null,
  description text not null,
  amount integer not null check (amount > 0),
  method payment_method not null,
  recorded_by uuid not null references employees,
  recorded_at timestamptz not null default now(),
  voided_at timestamptz, voided_by uuid references employees
);
create index expenses_spent_on_idx on expenses (spent_on);

create table supplies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique, unit text not null,
  low_stock_threshold numeric(10,2) not null default 0 check (low_stock_threshold >= 0),
  is_active boolean not null default true
);

-- Stock is the sum of movements. A purchase always links to its expense.
create table supply_movements (
  id bigint generated always as identity primary key,
  supply_id uuid not null references supplies,
  kind supply_movement_kind not null,
  quantity numeric(10,2) not null check (quantity <> 0),
  expense_id uuid references expenses,
  occurred_at timestamptz not null default now(),
  recorded_by uuid not null references employees,
  check ((kind = 'purchase') = (expense_id is not null)),
  check (kind <> 'purchase' or quantity > 0),
  check (kind <> 'usage' or quantity < 0)
);
create index supply_movements_supply_idx on supply_movements (supply_id);

create table activity_logs (
  id bigint generated always as identity primary key,
  employee_id uuid not null references employees,
  action text not null, subject_id uuid, details jsonb,
  occurred_at timestamptz not null default now()
);

create view order_balances as
select o.id as order_id, i.subtotal, o.discount_amount,
       coalesce(u.covered, 0) as package_covered,
       i.subtotal - o.discount_amount - coalesce(u.covered, 0) as total,
       coalesce(p.paid, 0) as paid,
       i.subtotal - o.discount_amount - coalesce(u.covered, 0)
         - coalesce(p.paid, 0) as balance_due
from orders o
join (select order_id, sum(subtotal)::integer as subtotal
      from order_items group by order_id) i on i.order_id = o.id
left join (select order_id, sum(covered_amount)::integer as covered
           from package_usages group by order_id) u on u.order_id = o.id
left join (select order_id, sum(amount)::integer as paid
           from payments where voided_at is null
           group by order_id) p on p.order_id = o.id;

create view supply_levels as
select s.id as supply_id, coalesce(sum(m.quantity), 0) as on_hand,
       coalesce(sum(m.quantity), 0) <= s.low_stock_threshold as is_low
from supplies s left join supply_movements m on m.supply_id = s.id
group by s.id;

create view customer_package_balances as
select c.id as customer_package_id, c.customer_id, c.expires_at,
       c.quantity - coalesce(sum(u.quantity), 0) as remaining
from customer_packages c
left join package_usages u on u.customer_package_id = c.id
group by c.id;

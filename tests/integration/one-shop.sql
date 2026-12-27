-- A shop as phase 1 left it: orders, a deposit, a cancelled order, a package, a voucher, and stock.
insert into shop (name, address, whatsapp, opening_hours, time_zone, feedback_voucher_enabled,
  feedback_voucher_amount, feedback_voucher_valid_days, message_ready, shelves)
values ('Laundry Lama', 'Jl. Contoh 1', '6281200000000', 'Senin sampai Sabtu, 07.30 - 21.00',
  'Asia/Makassar', true, 5000, 30, 'Halo {nama}, {nota} siap.', '{A1,Z9}');
insert into employees (id, name, role, email, password_hash, is_active) values
  ('00000000-0000-4000-8000-000000000001', 'Pemilik', 'owner', 'pemilik@lama.id', 'x', true),
  ('00000000-0000-4000-8000-000000000002', 'Kasir', 'cashier', 'kasir@lama.id', 'x', true),
  ('00000000-0000-4000-8000-000000000003', 'Petugas', 'operator', 'petugas@lama.id', 'x', false);
insert into customers (id, name, whatsapp, notes) values
  ('00000000-0000-4000-8000-000000000011', 'Pelanggan Satu', '6281200000011', 'Pewangi biasa'),
  ('00000000-0000-4000-8000-000000000012', 'Pelanggan Dua', '6281200000012', null);
insert into services (id, name, unit, price, turnaround_days) values
  ('00000000-0000-4000-8000-000000000021', 'Cuci setrika', 'kg', 8000, 2),
  ('00000000-0000-4000-8000-000000000022', 'Bed cover', 'piece', 30000, 3);
insert into promotions (id, name, percent_off, starts_on)
values ('00000000-0000-4000-8000-000000000031', 'Promo lama', 10, '2026-01-01');
insert into packages (id, name, service_id, quantity, price, valid_days)
values ('00000000-0000-4000-8000-000000000041', 'Paket 20 kilo',
  '00000000-0000-4000-8000-000000000021', 20, 140000, 90);
insert into daily_order_counters (order_date, last_number) values ('2026-12-01', 4);
insert into orders (id, order_date, daily_number, tracking_code, customer_id, status, due_at,
  discount_amount, promotion_id, completed_at, cancelled_at, cancel_reason, created_by) values
  ('00000000-0000-4000-8000-000000000051', '2026-12-01', 1, 'aaaaaaaaaaaaaaaaaaaaa1',
    '00000000-0000-4000-8000-000000000011', 'completed', now(), 0, null, now(), null, null,
    '00000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-000000000052', '2026-12-01', 2, 'aaaaaaaaaaaaaaaaaaaaa2',
    '00000000-0000-4000-8000-000000000011', 'washing', now(), 0, null, null, null, null,
    '00000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-000000000053', '2026-12-01', 3, 'aaaaaaaaaaaaaaaaaaaaa3',
    '00000000-0000-4000-8000-000000000012', 'ready', now(), 3000,
    '00000000-0000-4000-8000-000000000031', null, null, null,
    '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000054', '2026-12-01', 4, 'aaaaaaaaaaaaaaaaaaaaa4',
    '00000000-0000-4000-8000-000000000012', 'received', now(), 0, null, null, now(), 'Salah catat',
    '00000000-0000-4000-8000-000000000001');
insert into order_items (id, order_id, service_id, package_id, item_name, unit, unit_price, quantity) values
  ('00000000-0000-4000-8000-000000000061', '00000000-0000-4000-8000-000000000051', null,
    '00000000-0000-4000-8000-000000000041', 'Paket 20 kilo', 'package', 140000, 1),
  ('00000000-0000-4000-8000-000000000062', '00000000-0000-4000-8000-000000000052',
    '00000000-0000-4000-8000-000000000021', null, 'Cuci setrika', 'kg', 8000, 3.2),
  ('00000000-0000-4000-8000-000000000063', '00000000-0000-4000-8000-000000000053',
    '00000000-0000-4000-8000-000000000022', null, 'Bed cover', 'piece', 30000, 1),
  ('00000000-0000-4000-8000-000000000064', '00000000-0000-4000-8000-000000000054',
    '00000000-0000-4000-8000-000000000022', null, 'Bed cover', 'piece', 30000, 2);
insert into payments (id, order_id, amount, method, received_by, voided_at, voided_by) values
  (gen_random_uuid(), '00000000-0000-4000-8000-000000000051', 140000, 'cash',
    '00000000-0000-4000-8000-000000000002', null, null),
  (gen_random_uuid(), '00000000-0000-4000-8000-000000000053', 10000, 'qris',
    '00000000-0000-4000-8000-000000000002', null, null),
  (gen_random_uuid(), '00000000-0000-4000-8000-000000000054', 60000, 'cash',
    '00000000-0000-4000-8000-000000000002', now(), '00000000-0000-4000-8000-000000000001');
insert into customer_packages (id, customer_id, package_id, order_item_id, quantity, expires_at)
values ('00000000-0000-4000-8000-000000000071', '00000000-0000-4000-8000-000000000011',
  '00000000-0000-4000-8000-000000000041', '00000000-0000-4000-8000-000000000061', 20,
  now() + interval '60 days');
insert into package_usages (customer_package_id, order_id, quantity, covered_amount)
values ('00000000-0000-4000-8000-000000000071', '00000000-0000-4000-8000-000000000052', 3.2, 25600);
insert into order_status_events (order_id, status, changed_by)
  select id, status, created_by from orders;
insert into feedback (id, order_id, rating)
values ('00000000-0000-4000-8000-000000000081', '00000000-0000-4000-8000-000000000051', 5);
insert into vouchers (customer_id, feedback_id, amount, expires_at)
values ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000081', 5000,
  now() + interval '30 days');
insert into expenses (id, spent_on, category, description, amount, method, recorded_by)
values ('00000000-0000-4000-8000-000000000091', '2026-12-01', 'supplies', 'Deterjen, 10 liter',
  200000, 'cash', '00000000-0000-4000-8000-000000000001');
insert into supplies (id, name, unit, low_stock_threshold)
values ('00000000-0000-4000-8000-000000000092', 'Deterjen', 'liter', 3);
insert into supply_movements (supply_id, kind, quantity, expense_id, recorded_by) values
  ('00000000-0000-4000-8000-000000000092', 'purchase', 10, '00000000-0000-4000-8000-000000000091',
    '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000092', 'adjustment', -2.5, null,
    '00000000-0000-4000-8000-000000000001');

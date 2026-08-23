-- Users Queries
-- name: CreateUser :one
INSERT INTO users (name, email, password_hash, role, is_active, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
RETURNING *;

-- name: GetUserByID :one
SELECT * FROM users WHERE id = $1 LIMIT 1;

-- name: GetUserByEmail :one
SELECT * FROM users WHERE email = $1 LIMIT 1;

-- name: UpdateUser :one
UPDATE users
SET name = $2, email = $3, password_hash = $4, role = $5, is_active = $6, updated_at = NOW()
WHERE id = $1
RETURNING *;

-- name: ListUsers :many
SELECT * FROM users
ORDER BY created_at DESC
LIMIT $1 OFFSET $2;

-- name: CountUsers :one
SELECT COUNT(*) FROM users;

-- Customers Queries
-- name: CreateCustomer :one
INSERT INTO customers (name, phone, address, notes, created_at, updated_at)
VALUES ($1, $2, $3, $4, NOW(), NOW())
RETURNING *;

-- name: GetCustomerByID :one
SELECT * FROM customers WHERE id = $1 LIMIT 1;

-- name: UpdateCustomer :one
UPDATE customers
SET name = $2, phone = $3, address = $4, notes = $5, updated_at = NOW()
WHERE id = $1
RETURNING *;

-- name: DeleteCustomer :exec
DELETE FROM customers WHERE id = $1;

-- name: ListCustomers :many
SELECT * FROM customers
WHERE name ILIKE $1 OR phone ILIKE $1
ORDER BY
  CASE WHEN $4::varchar = 'name_asc' THEN name END ASC,
  CASE WHEN $4::varchar = 'name_desc' THEN name END DESC,
  CASE WHEN $4::varchar = 'phone_asc' THEN phone END ASC,
  CASE WHEN $4::varchar = 'phone_desc' THEN phone END DESC,
  CASE WHEN $4::varchar = 'created_at_asc' THEN created_at END ASC,
  CASE WHEN $4::varchar = 'created_at_desc' OR $4::varchar = '' THEN created_at END DESC
LIMIT $2 OFFSET $3;

-- name: CountCustomers :one
SELECT COUNT(*) FROM customers
WHERE name ILIKE $1 OR phone ILIKE $1;

-- Services Queries
-- name: CreateService :one
INSERT INTO laundry_services (name, unit, price, estimated_duration_hours, is_active, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
RETURNING *;

-- name: GetServiceByID :one
SELECT * FROM laundry_services WHERE id = $1 LIMIT 1;

-- name: UpdateService :one
UPDATE laundry_services
SET name = $2, unit = $3, price = $4, estimated_duration_hours = $5, is_active = $6, updated_at = NOW()
WHERE id = $1
RETURNING *;

-- name: DeleteService :exec
DELETE FROM laundry_services WHERE id = $1;

-- name: ListServices :many
SELECT * FROM laundry_services
WHERE name ILIKE $1 AND ($2::boolean = TRUE OR is_active = TRUE)
ORDER BY
  CASE WHEN $5::varchar = 'name_asc' THEN name END ASC,
  CASE WHEN $5::varchar = 'name_desc' THEN name END DESC,
  CASE WHEN $5::varchar = 'price_asc' THEN price END ASC,
  CASE WHEN $5::varchar = 'price_desc' THEN price END DESC,
  CASE WHEN $5::varchar = 'created_at_asc' THEN created_at END ASC,
  CASE WHEN $5::varchar = 'created_at_desc' OR $5::varchar = '' THEN created_at END DESC
LIMIT $3 OFFSET $4;

-- name: CountServices :one
SELECT COUNT(*) FROM laundry_services
WHERE name ILIKE $1 AND ($2::boolean = TRUE OR is_active = TRUE);

-- Orders Queries
-- name: CreateOrder :one
INSERT INTO orders (
    invoice_number, customer_id, status, received_at, estimated_finished_at, finished_at,
    subtotal, discount, total, payment_status, notes, created_by, created_at, updated_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW())
RETURNING *;

-- name: GetOrderByID :one
SELECT o.*, c.name AS customer_name, c.phone AS customer_phone, u.name AS creator_name
FROM orders o
JOIN customers c ON o.customer_id = c.id
JOIN users u ON o.created_by = u.id
WHERE o.id = $1 LIMIT 1;

-- name: GetOrderByInvoice :one
SELECT o.*, c.name AS customer_name, c.phone AS customer_phone, u.name AS creator_name
FROM orders o
JOIN customers c ON o.customer_id = c.id
JOIN users u ON o.created_by = u.id
WHERE o.invoice_number = $1 LIMIT 1;

-- name: UpdateOrder :one
UPDATE orders
SET customer_id = $2, status = $3, estimated_finished_at = $4, finished_at = $5,
    subtotal = $6, discount = $7, total = $8, payment_status = $9, notes = $10, updated_at = NOW()
WHERE id = $1
RETURNING *;

-- name: UpdateOrderStatus :one
UPDATE orders
SET status = sqlc.arg(status)::varchar, finished_at = CASE WHEN sqlc.arg(status)::varchar IN ('COMPLETED', 'CANCELLED') THEN NOW() ELSE finished_at END, updated_at = NOW()
WHERE id = sqlc.arg(id)
RETURNING *;

-- name: UpdateOrderPaymentStatus :one
UPDATE orders
SET payment_status = $2, updated_at = NOW()
WHERE id = $1
RETURNING *;

-- name: GetLatestInvoiceForDate :one
SELECT invoice_number FROM orders
WHERE invoice_number LIKE $1
ORDER BY invoice_number DESC
LIMIT 1;

-- name: ListOrders :many
SELECT o.*, c.name AS customer_name, c.phone AS customer_phone
FROM orders o
JOIN customers c ON o.customer_id = c.id
WHERE (c.name ILIKE $1 OR o.invoice_number ILIKE $1)
  AND ($2::varchar = '' OR o.status = $2)
  AND ($3::varchar = '' OR o.payment_status = $3)
ORDER BY
  CASE WHEN $6::varchar = 'total_asc' THEN o.total END ASC,
  CASE WHEN $6::varchar = 'total_desc' THEN o.total END DESC,
  CASE WHEN $6::varchar = 'status_asc' THEN o.status END ASC,
  CASE WHEN $6::varchar = 'status_desc' THEN o.status END DESC,
  CASE WHEN $6::varchar = 'payment_status_asc' THEN o.payment_status END ASC,
  CASE WHEN $6::varchar = 'payment_status_desc' THEN o.payment_status END DESC,
  CASE WHEN $6::varchar = 'created_at_asc' THEN o.created_at END ASC,
  CASE WHEN $6::varchar = 'created_at_desc' OR $6::varchar = '' THEN o.created_at END DESC
LIMIT $4 OFFSET $5;

-- name: CountOrders :one
SELECT COUNT(*)
FROM orders o
JOIN customers c ON o.customer_id = c.id
WHERE (c.name ILIKE $1 OR o.invoice_number ILIKE $1)
  AND ($2::varchar = '' OR o.status = $2)
  AND ($3::varchar = '' OR o.payment_status = $3);

-- Order Items Queries
-- name: CreateOrderItem :one
INSERT INTO order_items (order_id, service_id, service_name, unit, quantity, unit_price, subtotal, created_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
RETURNING *;

-- name: ListOrderItemsByOrderID :many
SELECT * FROM order_items WHERE order_id = $1 ORDER BY created_at ASC;

-- Order Status Histories Queries
-- name: CreateOrderStatusHistory :one
INSERT INTO order_status_histories (order_id, previous_status, new_status, changed_by, notes, created_at)
VALUES ($1, $2, $3, $4, $5, NOW())
RETURNING *;

-- name: ListOrderStatusHistoriesByOrderID :many
SELECT h.*, u.name AS changer_name
FROM order_status_histories h
JOIN users u ON h.changed_by = u.id
WHERE h.order_id = $1
ORDER BY h.created_at ASC;

-- Payments Queries
-- name: CreatePayment :one
INSERT INTO payments (order_id, amount, payment_method, paid_at, received_by, reference_number, notes, created_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
RETURNING *;

-- name: ListPaymentsByOrderID :many
SELECT p.*, u.name AS receiver_name
FROM payments p
JOIN users u ON p.received_by = u.id
WHERE p.order_id = $1
ORDER BY p.paid_at ASC;

-- name: ListAllPayments :many
SELECT p.*, o.invoice_number, c.name AS customer_name
FROM payments p
JOIN orders o ON p.order_id = o.id
JOIN customers c ON o.customer_id = c.id
ORDER BY p.paid_at DESC
LIMIT $1 OFFSET $2;

-- name: GetTotalPaymentsForOrder :one
SELECT COALESCE(SUM(amount), 0.00)::numeric FROM payments WHERE order_id = $1;

-- Expenses Queries
-- name: CreateExpense :one
INSERT INTO expenses (category, description, amount, expense_date, created_by, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
RETURNING *;

-- name: GetExpenseByID :one
SELECT * FROM expenses WHERE id = $1 LIMIT 1;

-- name: UpdateExpense :one
UPDATE expenses
SET category = $2, description = $3, amount = $4, expense_date = $5, updated_at = NOW()
WHERE id = $1
RETURNING *;

-- name: DeleteExpense :exec
DELETE FROM expenses WHERE id = $1;

-- name: ListExpenses :many
SELECT e.*, u.name AS creator_name
FROM expenses e
JOIN users u ON e.created_by = u.id
WHERE e.category ILIKE $1 OR e.description ILIKE $1
ORDER BY
  CASE WHEN $4::varchar = 'amount_asc' THEN e.amount END ASC,
  CASE WHEN $4::varchar = 'amount_desc' THEN e.amount END DESC,
  CASE WHEN $4::varchar = 'expense_date_asc' THEN e.expense_date END ASC,
  CASE WHEN $4::varchar = 'expense_date_desc' OR $4::varchar = '' THEN e.expense_date END DESC
LIMIT $2 OFFSET $3;

-- name: CountExpenses :one
SELECT COUNT(*)
FROM expenses e
WHERE e.category ILIKE $1 OR e.description ILIKE $1;

-- Report / Dashboard Queries
-- name: GetDashboardStats :one
SELECT
    COALESCE(COUNT(CASE WHEN DATE(created_at) = CURRENT_DATE THEN 1 END), 0)::bigint AS orders_today,
    COALESCE(COUNT(CASE WHEN status IN ('RECEIVED', 'WASHING', 'DRYING', 'IRONING', 'READY_FOR_PICKUP') THEN 1 END), 0)::bigint AS orders_in_progress,
    COALESCE(COUNT(CASE WHEN status = 'READY_FOR_PICKUP' THEN 1 END), 0)::bigint AS orders_ready,
    COALESCE(COUNT(CASE WHEN status = 'COMPLETED' AND DATE(finished_at) = CURRENT_DATE THEN 1 END), 0)::bigint AS completed_today,
    COALESCE(SUM(CASE WHEN DATE(created_at) = CURRENT_DATE THEN total ELSE 0 END), 0.00)::numeric AS revenue_today,
    COALESCE(SUM(CASE WHEN payment_status != 'PAID' THEN total - (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE order_id = orders.id) ELSE 0 END), 0.00)::numeric AS total_receivable
FROM orders;

-- name: GetDailyReport :many
SELECT 
    d.date::date AS report_date,
    COALESCE(o.total_orders, 0)::bigint AS total_orders,
    COALESCE(o.total_sales, 0.00)::numeric AS total_sales,
    COALESCE(p.total_payments, 0.00)::numeric AS total_payments,
    COALESCE(e.total_expenses, 0.00)::numeric AS total_expenses
FROM generate_series(
    sqlc.arg(start_date)::date, 
    sqlc.arg(end_date)::date, 
    '1 day'::interval
) d(date)
LEFT JOIN (
    SELECT 
        DATE(created_at) AS order_date,
        COUNT(id) AS total_orders,
        SUM(total) AS total_sales
    FROM orders
    WHERE created_at >= sqlc.arg(start_date) AND created_at <= sqlc.arg(end_date)
    GROUP BY DATE(created_at)
) o ON o.order_date = d.date::date
LEFT JOIN (
    SELECT 
        DATE(paid_at) AS payment_date,
        SUM(amount) AS total_payments
    FROM payments
    WHERE paid_at >= sqlc.arg(start_date) AND paid_at <= sqlc.arg(end_date)
    GROUP BY DATE(paid_at)
) p ON p.payment_date = d.date::date
LEFT JOIN (
    SELECT 
        expense_date,
        SUM(amount) AS total_expenses
    FROM expenses
    WHERE expense_date >= sqlc.arg(start_date)::date AND expense_date <= sqlc.arg(end_date)::date
    GROUP BY expense_date
) e ON e.expense_date = d.date::date
ORDER BY report_date ASC;

-- name: GetMonthlyReport :many
SELECT 
    m.month::date AS report_month,
    COALESCE(o.total_orders, 0)::bigint AS total_orders,
    COALESCE(o.total_sales, 0.00)::numeric AS total_sales,
    COALESCE(p.total_payments, 0.00)::numeric AS total_payments,
    COALESCE(e.total_expenses, 0.00)::numeric AS total_expenses
FROM generate_series(
    DATE_TRUNC('month', sqlc.arg(start_date)::date)::date, 
    DATE_TRUNC('month', sqlc.arg(end_date)::date)::date, 
    '1 month'::interval
) m(month)
LEFT JOIN (
    SELECT 
        DATE_TRUNC('month', created_at)::date AS order_month,
        COUNT(id) AS total_orders,
        SUM(total) AS total_sales
    FROM orders
    WHERE created_at >= sqlc.arg(start_date) AND created_at <= sqlc.arg(end_date)
    GROUP BY DATE_TRUNC('month', created_at)
) o ON o.order_month = m.month::date
LEFT JOIN (
    SELECT 
        DATE_TRUNC('month', paid_at)::date AS payment_month,
        SUM(amount) AS total_payments
    FROM payments
    WHERE paid_at >= sqlc.arg(start_date) AND paid_at <= sqlc.arg(end_date)
    GROUP BY DATE_TRUNC('month', paid_at)
) p ON p.payment_month = m.month::date
LEFT JOIN (
    SELECT 
        DATE_TRUNC('month', expense_date)::date AS expense_month,
        SUM(amount) AS total_expenses
    FROM expenses
    WHERE expense_date >= sqlc.arg(start_date)::date AND expense_date <= sqlc.arg(end_date)::date
    GROUP BY DATE_TRUNC('month', expense_date)
) e ON e.expense_month = m.month::date
ORDER BY report_month ASC;

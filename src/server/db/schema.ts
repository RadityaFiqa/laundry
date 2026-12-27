import { pgTable, check, smallint, text, boolean, integer, unique, uuid, timestamp, bigint, index, foreignKey, date, numeric, jsonb, pgView, pgEnum, customType } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

/** `updated_at` is maintained by a trigger, see drizzle/0004_change_log.sql. */
const createdAt = timestamp("created_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull();
const updatedAt = timestamp("updated_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull();

export const employeeRole = pgEnum("employee_role", ['owner', 'cashier', 'operator'])
export const expenseCategory = pgEnum("expense_category", ['supplies', 'utilities', 'salary', 'rent', 'maintenance', 'other'])
export const orderStatus = pgEnum("order_status", ['received', 'washing', 'drying', 'ironing', 'packing', 'ready', 'completed'])
export const paymentMethod = pgEnum("payment_method", ['cash', 'qris', 'transfer'])
export const serviceUnit = pgEnum("service_unit", ['kg', 'piece', 'pair', 'package'])
export const supplyMovementKind = pgEnum("supply_movement_kind", ['purchase', 'usage', 'adjustment'])


export const shop = pgTable("shop", {
	id: smallint().default(1).primaryKey().notNull(),
	name: text().notNull(),
	address: text(),
	whatsapp: text().notNull(),
	openingHours: text("opening_hours"),
	timeZone: text("time_zone").default('Asia/Jakarta').notNull(),
	googleReviewUrl: text("google_review_url"),
	feedbackVoucherEnabled: boolean("feedback_voucher_enabled").default(false).notNull(),
	feedbackVoucherAmount: integer("feedback_voucher_amount"),
	feedbackVoucherValidDays: smallint("feedback_voucher_valid_days"),
	/** Null means the default text in modules/shop/messages.ts. */
	messageSaved: text("message_saved"),
	messageReady: text("message_ready"),
	messageCompleted: text("message_completed"),
	shelves: text().array().default(sql`'{A1,A2,A3,A4,B1,B2,B3,B4}'::text[]`).notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	check("shop_id_check", sql`id = 1`),
	check("shop_feedback_voucher_amount_check", sql`feedback_voucher_amount > 0`),
	check("shop_feedback_voucher_valid_days_check", sql`feedback_voucher_valid_days > 0`),
	check("shop_check", sql`(NOT feedback_voucher_enabled) OR ((feedback_voucher_amount IS NOT NULL) AND (feedback_voucher_valid_days IS NOT NULL))`),
]);

export const employees = pgTable("employees", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	role: employeeRole().notNull(),
	email: text().notNull(),
	passwordHash: text("password_hash").notNull(),
	mustChangePassword: boolean("must_change_password").default(false).notNull(),
	totpSecretEncrypted: bytea("totp_secret_encrypted"),
	totpPendingSecretEncrypted: bytea("totp_pending_secret_encrypted"),
	totpEnabledAt: timestamp("totp_enabled_at", { withTimezone: true, mode: 'date' }),
	totpLastStep: bigint("totp_last_step", { mode: "number" }),
	failedLoginAttempts: smallint("failed_login_attempts").default(0).notNull(),
	lockedUntil: timestamp("locked_until", { withTimezone: true, mode: 'date' }),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	unique("employees_email_key").on(table.email),
	check("employees_email_check", sql`email = lower(email)`),
	check("employees_check", sql`(totp_enabled_at IS NULL) OR (totp_secret_encrypted IS NOT NULL)`),
]);

export const recoveryCodes = pgTable("recovery_codes", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	employeeId: uuid("employee_id").notNull(),
	codeHash: text("code_hash").notNull(),
	usedAt: timestamp("used_at", { withTimezone: true, mode: 'date' }),
	createdAt,
	updatedAt,
}, (table) => [
	index("recovery_codes_employee_idx").using("btree", table.employeeId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.employeeId],
			foreignColumns: [employees.id],
			name: "recovery_codes_employee_id_fkey"
		}),
	unique("recovery_codes_code_hash_key").on(table.codeHash),
]);

export const sessions = pgTable("sessions", {
	tokenHash: text("token_hash").primaryKey().notNull(),
	employeeId: uuid("employee_id").notNull(),
	twoFactorVerifiedAt: timestamp("two_factor_verified_at", { withTimezone: true, mode: 'date' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'date' }).notNull(),
	updatedAt,
}, (table) => [
	index("sessions_employee_idx").using("btree", table.employeeId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.employeeId],
			foreignColumns: [employees.id],
			name: "sessions_employee_id_fkey"
		}),
]);

export const services = pgTable("services", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	unit: serviceUnit().notNull(),
	price: integer().notNull(),
	turnaroundDays: smallint("turnaround_days").notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	check("services_price_check", sql`price >= 0`),
	check("services_turnaround_days_check", sql`turnaround_days >= 0`),
]);

export const promotions = pgTable("promotions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	percentOff: smallint("percent_off"),
	amountOff: integer("amount_off"),
	minSubtotal: integer("min_subtotal").default(0).notNull(),
	serviceId: uuid("service_id"),
	startsOn: date("starts_on").notNull(),
	endsOn: date("ends_on"),
	isActive: boolean("is_active").default(true).notNull(),
	showOnTracking: boolean("show_on_tracking").default(true).notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	foreignKey({
			columns: [table.serviceId],
			foreignColumns: [services.id],
			name: "promotions_service_id_fkey"
		}),
	check("promotions_percent_off_check", sql`(percent_off >= 1) AND (percent_off <= 100)`),
	check("promotions_amount_off_check", sql`amount_off > 0`),
	check("promotions_min_subtotal_check", sql`min_subtotal >= 0`),
	check("promotions_check", sql`num_nonnulls(percent_off, amount_off) = 1`),
	check("promotions_check1", sql`(ends_on IS NULL) OR (ends_on >= starts_on)`),
]);

export const packages = pgTable("packages", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	serviceId: uuid("service_id").notNull(),
	quantity: numeric({ precision: 6, scale:  1 }).notNull(),
	price: integer().notNull(),
	validDays: smallint("valid_days").notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	showOnTracking: boolean("show_on_tracking").default(true).notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	foreignKey({
			columns: [table.serviceId],
			foreignColumns: [services.id],
			name: "packages_service_id_fkey"
		}),
	check("packages_quantity_check", sql`quantity > (0)::numeric`),
	check("packages_price_check", sql`price >= 0`),
	check("packages_valid_days_check", sql`valid_days > 0`),
]);

export const dailyOrderCounters = pgTable("daily_order_counters", {
	orderDate: date("order_date").primaryKey().notNull(),
	lastNumber: integer("last_number").notNull(),
	createdAt,
	updatedAt,
});

export const customers = pgTable("customers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	whatsapp: text().notNull(),
	notes: text(),
	// When someone last opened a reminder for this customer in WhatsApp.
	remindedAt: timestamp("reminded_at", { withTimezone: true, mode: 'date' }),
	createdAt,
	updatedAt,
}, (table) => [
	unique("customers_whatsapp_key").on(table.whatsapp),
]);

export const orders = pgTable("orders", {
	id: uuid().primaryKey().notNull(),
	orderDate: date("order_date").notNull(),
	dailyNumber: integer("daily_number").notNull(),
	trackingCode: text("tracking_code").notNull(),
	customerId: uuid("customer_id").notNull(),
	status: orderStatus().default('received').notNull(),
	receivedAt: timestamp("received_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	dueAt: timestamp("due_at", { withTimezone: true, mode: 'date' }).notNull(),
	bagCount: smallint("bag_count").default(1).notNull(),
	shelf: text(),
	notes: text(),
	holdReason: text("hold_reason"),
	cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: 'date' }),
	cancelReason: text("cancel_reason"),
	cancelledBy: uuid("cancelled_by").references(() => employees.id),
	promotionId: uuid("promotion_id"),
	discountAmount: integer("discount_amount").default(0).notNull(),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'date' }),
	createdBy: uuid("created_by").notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	index("orders_active_idx").using("btree", table.status.asc().nullsLast().op("enum_ops"), table.dueAt.asc().nullsLast().op("enum_ops")).where(sql`((status <> 'completed'::order_status) AND (cancelled_at IS NULL))`),
	index("orders_customer_idx").using("btree", table.customerId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.customerId],
			foreignColumns: [customers.id],
			name: "orders_customer_id_fkey"
		}),
	foreignKey({
			columns: [table.promotionId],
			foreignColumns: [promotions.id],
			name: "orders_promotion_id_fkey"
		}),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [employees.id],
			name: "orders_created_by_fkey"
		}),
	unique("orders_order_date_daily_number_key").on(table.orderDate, table.dailyNumber),
	unique("orders_tracking_code_key").on(table.trackingCode),
	check("orders_tracking_code_check", sql`length(tracking_code) >= 22`),
	check("orders_bag_count_check", sql`bag_count > 0`),
	check("orders_discount_amount_check", sql`discount_amount >= 0`),
	check("orders_check", sql`(cancelled_at IS NULL) = (cancel_reason IS NULL)`),
	check("orders_check1", sql`(status = 'completed'::order_status) = (completed_at IS NOT NULL)`),
]);

export const orderItems = pgTable("order_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	serviceId: uuid("service_id"),
	packageId: uuid("package_id"),
	itemName: text("item_name").notNull(),
	unit: serviceUnit().notNull(),
	unitPrice: integer("unit_price").notNull(),
	quantity: numeric({ precision: 6, scale:  1 }).notNull(),
	subtotal: integer().generatedAlwaysAs(sql`(round(((unit_price)::numeric * quantity)))::integer`),
	createdAt,
	updatedAt,
}, (table) => [
	index("order_items_order_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "order_items_order_id_fkey"
		}),
	foreignKey({
			columns: [table.serviceId],
			foreignColumns: [services.id],
			name: "order_items_service_id_fkey"
		}),
	foreignKey({
			columns: [table.packageId],
			foreignColumns: [packages.id],
			name: "order_items_package_id_fkey"
		}),
	check("order_items_unit_price_check", sql`unit_price >= 0`),
	check("order_items_quantity_check", sql`quantity > (0)::numeric`),
	check("order_items_check", sql`(unit = 'kg'::service_unit) OR (quantity = trunc(quantity))`),
	check("order_items_check1", sql`num_nonnulls(service_id, package_id) = 1`),
	check("order_items_check2", sql`(unit = 'package'::service_unit) = (package_id IS NOT NULL)`),
]);

export const payments = pgTable("payments", {
	id: uuid().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	amount: integer().notNull(),
	method: paymentMethod().notNull(),
	paidAt: timestamp("paid_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	receivedBy: uuid("received_by").notNull(),
	voidedAt: timestamp("voided_at", { withTimezone: true, mode: 'date' }),
	voidedBy: uuid("voided_by"),
	voidReason: text("void_reason"),
	createdAt,
	updatedAt,
}, (table) => [
	index("payments_order_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("payments_paid_at_idx").using("btree", table.paidAt.asc().nullsLast().op("timestamptz_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "payments_order_id_fkey"
		}),
	foreignKey({
			columns: [table.receivedBy],
			foreignColumns: [employees.id],
			name: "payments_received_by_fkey"
		}),
	foreignKey({
			columns: [table.voidedBy],
			foreignColumns: [employees.id],
			name: "payments_voided_by_fkey"
		}),
	check("payments_amount_check", sql`amount > 0`),
]);

export const customerPackages = pgTable("customer_packages", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	customerId: uuid("customer_id").notNull(),
	packageId: uuid("package_id").notNull(),
	orderItemId: uuid("order_item_id").notNull(),
	quantity: numeric({ precision: 6, scale:  1 }).notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'date' }).notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	index("customer_packages_customer_idx").using("btree", table.customerId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.customerId],
			foreignColumns: [customers.id],
			name: "customer_packages_customer_id_fkey"
		}),
	foreignKey({
			columns: [table.packageId],
			foreignColumns: [packages.id],
			name: "customer_packages_package_id_fkey"
		}),
	foreignKey({
			columns: [table.orderItemId],
			foreignColumns: [orderItems.id],
			name: "customer_packages_order_item_id_fkey"
		}),
	unique("customer_packages_order_item_id_key").on(table.orderItemId),
	check("customer_packages_quantity_check", sql`quantity > (0)::numeric`),
]);

export const packageUsages = pgTable("package_usages", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	customerPackageId: uuid("customer_package_id").notNull(),
	orderId: uuid("order_id").notNull(),
	quantity: numeric({ precision: 6, scale:  1 }).notNull(),
	coveredAmount: integer("covered_amount").notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	index("package_usages_order_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.customerPackageId],
			foreignColumns: [customerPackages.id],
			name: "package_usages_customer_package_id_fkey"
		}),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "package_usages_order_id_fkey"
		}),
	unique("package_usages_customer_package_id_order_id_key").on(table.customerPackageId, table.orderId),
	check("package_usages_quantity_check", sql`quantity > (0)::numeric`),
	check("package_usages_covered_amount_check", sql`covered_amount >= 0`),
]);

export const orderStatusEvents = pgTable("order_status_events", {
	id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity({ name: "order_status_events_id_seq", startWith: 1, increment: 1, minValue: 1, maxValue: "9223372036854775807", cache: 1 }),
	orderId: uuid("order_id").notNull(),
	status: orderStatus().notNull(),
	occurredAt: timestamp("occurred_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	changedBy: uuid("changed_by").notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	index("order_status_events_order_idx").using("btree", table.orderId.asc().nullsLast().op("timestamptz_ops"), table.occurredAt.asc().nullsLast().op("timestamptz_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "order_status_events_order_id_fkey"
		}),
	foreignKey({
			columns: [table.changedBy],
			foreignColumns: [employees.id],
			name: "order_status_events_changed_by_fkey"
		}),
]);

export const feedback = pgTable("feedback", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	rating: smallint().notNull(),
	topics: text().array().default([""]).notNull(),
	comment: text(),
	submittedAt: timestamp("submitted_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: 'date' }),
	resolvedBy: uuid("resolved_by"),
	createdAt,
	updatedAt,
}, (table) => [
	index("feedback_follow_up_idx").using("btree", table.submittedAt.asc().nullsLast().op("timestamptz_ops")).where(sql`((rating <= 2) AND (resolved_at IS NULL))`),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "feedback_order_id_fkey"
		}),
	foreignKey({
			columns: [table.resolvedBy],
			foreignColumns: [employees.id],
			name: "feedback_resolved_by_fkey"
		}),
	unique("feedback_order_id_key").on(table.orderId),
	check("feedback_rating_check", sql`(rating >= 1) AND (rating <= 5)`),
	check("feedback_topics_check", sql`topics <@ ARRAY['cleanliness'::text, 'scent'::text, 'punctuality'::text, 'service'::text]`),
	check("feedback_comment_check", sql`length(comment) <= 1000`),
]);

export const expenses = pgTable("expenses", {
	id: uuid().primaryKey().notNull(),
	spentOn: date("spent_on").notNull(),
	category: expenseCategory().notNull(),
	description: text().notNull(),
	amount: integer().notNull(),
	method: paymentMethod().notNull(),
	recordedBy: uuid("recorded_by").notNull(),
	recordedAt: timestamp("recorded_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	voidedAt: timestamp("voided_at", { withTimezone: true, mode: 'date' }),
	voidedBy: uuid("voided_by"),
	voidReason: text("void_reason"),
	createdAt,
	updatedAt,
}, (table) => [
	index("expenses_spent_on_idx").using("btree", table.spentOn.asc().nullsLast().op("date_ops")),
	foreignKey({
			columns: [table.recordedBy],
			foreignColumns: [employees.id],
			name: "expenses_recorded_by_fkey"
		}),
	foreignKey({
			columns: [table.voidedBy],
			foreignColumns: [employees.id],
			name: "expenses_voided_by_fkey"
		}),
	check("expenses_amount_check", sql`amount > 0`),
]);

export const vouchers = pgTable("vouchers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	customerId: uuid("customer_id").notNull(),
	feedbackId: uuid("feedback_id").notNull(),
	amount: integer().notNull(),
	issuedAt: timestamp("issued_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'date' }).notNull(),
	redeemedOrderId: uuid("redeemed_order_id"),
	redeemedAt: timestamp("redeemed_at", { withTimezone: true, mode: 'date' }),
	createdAt,
	updatedAt,
}, (table) => [
	index("vouchers_available_idx").using("btree", table.customerId.asc().nullsLast().op("timestamptz_ops"), table.expiresAt.asc().nullsLast().op("timestamptz_ops")).where(sql`(redeemed_order_id IS NULL)`),
	foreignKey({
			columns: [table.customerId],
			foreignColumns: [customers.id],
			name: "vouchers_customer_id_fkey"
		}),
	foreignKey({
			columns: [table.feedbackId],
			foreignColumns: [feedback.id],
			name: "vouchers_feedback_id_fkey"
		}),
	foreignKey({
			columns: [table.redeemedOrderId],
			foreignColumns: [orders.id],
			name: "vouchers_redeemed_order_id_fkey"
		}),
	unique("vouchers_feedback_id_key").on(table.feedbackId),
	// The feedback discount is given once per registered number.
	unique("vouchers_customer_id_key").on(table.customerId),
	unique("vouchers_redeemed_order_id_key").on(table.redeemedOrderId),
	check("vouchers_amount_check", sql`amount > 0`),
	check("vouchers_check", sql`expires_at > issued_at`),
	check("vouchers_check1", sql`(redeemed_order_id IS NULL) = (redeemed_at IS NULL)`),
]);

export const supplies = pgTable("supplies", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	unit: text().notNull(),
	lowStockThreshold: numeric("low_stock_threshold", { precision: 10, scale:  2 }).default('0').notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	unique("supplies_name_key").on(table.name),
	check("supplies_low_stock_threshold_check", sql`low_stock_threshold >= (0)::numeric`),
]);

export const supplyMovements = pgTable("supply_movements", {
	id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity({ name: "supply_movements_id_seq", startWith: 1, increment: 1, minValue: 1, maxValue: "9223372036854775807", cache: 1 }),
	supplyId: uuid("supply_id").notNull(),
	kind: supplyMovementKind().notNull(),
	quantity: numeric({ precision: 10, scale:  2 }).notNull(),
	expenseId: uuid("expense_id"),
	occurredAt: timestamp("occurred_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	recordedBy: uuid("recorded_by").notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	index("supply_movements_supply_idx").using("btree", table.supplyId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.supplyId],
			foreignColumns: [supplies.id],
			name: "supply_movements_supply_id_fkey"
		}),
	foreignKey({
			columns: [table.expenseId],
			foreignColumns: [expenses.id],
			name: "supply_movements_expense_id_fkey"
		}),
	foreignKey({
			columns: [table.recordedBy],
			foreignColumns: [employees.id],
			name: "supply_movements_recorded_by_fkey"
		}),
	check("supply_movements_quantity_check", sql`quantity <> (0)::numeric`),
	check("supply_movements_check", sql`(kind = 'purchase'::supply_movement_kind) = (expense_id IS NOT NULL)`),
	check("supply_movements_check1", sql`(kind <> 'purchase'::supply_movement_kind) OR (quantity > (0)::numeric)`),
	check("supply_movements_check2", sql`(kind <> 'usage'::supply_movement_kind) OR (quantity < (0)::numeric)`),
]);

export const activityLogs = pgTable("activity_logs", {
	id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity({ name: "activity_logs_id_seq", startWith: 1, increment: 1, minValue: 1, maxValue: "9223372036854775807", cache: 1 }),
	employeeId: uuid("employee_id").notNull(),
	action: text().notNull(),
	subjectId: uuid("subject_id"),
	details: jsonb(),
	occurredAt: timestamp("occurred_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	foreignKey({
			columns: [table.employeeId],
			foreignColumns: [employees.id],
			name: "activity_logs_employee_id_fkey"
		}),
]);
export const orderBalances = pgView("order_balances", {	orderId: uuid("order_id"),
	subtotal: integer(),
	discountAmount: integer("discount_amount"),
	packageCovered: integer("package_covered"),
	total: integer(),
	paid: integer(),
	balanceDue: integer("balance_due"),
}).as(sql`SELECT o.id AS order_id, i.subtotal, o.discount_amount, COALESCE(u.covered, 0) AS package_covered, i.subtotal - o.discount_amount - COALESCE(u.covered, 0) AS total, COALESCE(p.paid, 0) AS paid, i.subtotal - o.discount_amount - COALESCE(u.covered, 0) - COALESCE(p.paid, 0) AS balance_due FROM orders o JOIN ( SELECT order_items.order_id, sum(order_items.subtotal)::integer AS subtotal FROM order_items GROUP BY order_items.order_id) i ON i.order_id = o.id LEFT JOIN ( SELECT package_usages.order_id, sum(package_usages.covered_amount)::integer AS covered FROM package_usages GROUP BY package_usages.order_id) u ON u.order_id = o.id LEFT JOIN ( SELECT payments.order_id, sum(payments.amount)::integer AS paid FROM payments WHERE payments.voided_at IS NULL GROUP BY payments.order_id) p ON p.order_id = o.id`);

export const supplyLevels = pgView("supply_levels", {	supplyId: uuid("supply_id"),
	onHand: numeric("on_hand"),
	isLow: boolean("is_low"),
}).as(sql`SELECT s.id AS supply_id, COALESCE(sum(m.quantity), 0::numeric) AS on_hand, COALESCE(sum(m.quantity), 0::numeric) <= s.low_stock_threshold AS is_low FROM supplies s LEFT JOIN (SELECT sm.supply_id, sm.quantity FROM supply_movements sm LEFT JOIN expenses e ON e.id = sm.expense_id WHERE e.voided_at IS NULL) m ON m.supply_id = s.id GROUP BY s.id`);

/** A cancelled order gives its kilos back, and a package sold on a cancelled order disappears. */
export const customerPackageBalances = pgView("customer_package_balances", {	customerPackageId: uuid("customer_package_id"),
	customerId: uuid("customer_id"),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'date' }),
	remaining: numeric(),
}).as(sql`SELECT c.id AS customer_package_id, c.customer_id, c.expires_at, c.quantity - COALESCE(sum(u.quantity), 0::numeric) AS remaining FROM customer_packages c JOIN order_items i ON i.id = c.order_item_id JOIN orders seller ON seller.id = i.order_id AND seller.cancelled_at IS NULL LEFT JOIN (SELECT pu.customer_package_id, pu.quantity FROM package_usages pu JOIN orders o ON o.id = pu.order_id WHERE o.cancelled_at IS NULL) u ON u.customer_package_id = c.id GROUP BY c.id`);

/** Written by database triggers only, so no code path can forget it. Secrets and personal data are masked. */
export const changeLogs = pgTable("change_logs", {
	id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
	tableName: text("table_name").notNull(),
	rowId: text("row_id"),
	operation: text().notNull(),
	changedColumns: text("changed_columns").array(),
	before: jsonb(),
	after: jsonb(),
	// No foreign key: the log outlives whatever it describes.
	changedBy: uuid("changed_by"),
	createdAt,
	updatedAt,
}, (table) => [
	index("change_logs_row_idx").on(table.tableName, table.rowId),
	index("change_logs_created_idx").on(table.createdAt),
	check("change_logs_operation_check", sql`operation in ('insert', 'update', 'delete')`),
]);

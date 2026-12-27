import { uniqueIndex, primaryKey, time, pgTable, check, smallint, text, boolean, integer, unique, uuid, timestamp, bigint, index, foreignKey, date, numeric, jsonb, pgView, pgEnum, customType } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

/** `updated_at` is maintained by a trigger on every table, see drizzle/0004_change_log.sql. */
const createdAt = timestamp("created_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull();
const updatedAt = timestamp("updated_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull();

export const employeeRole = pgEnum("employee_role", ['owner', 'cashier', 'operator'])
export const expenseCategory = pgEnum("expense_category", ['supplies', 'utilities', 'salary', 'rent', 'maintenance', 'other'])
export const orderStatus = pgEnum("order_status", ['received', 'washing', 'drying', 'ironing', 'packing', 'ready', 'completed'])
export const paymentMethod = pgEnum("payment_method", ['cash', 'qris', 'transfer'])
export const serviceUnit = pgEnum("service_unit", ['kg', 'piece', 'pair', 'package'])
export const supplyMovementKind = pgEnum("supply_movement_kind", ['purchase', 'usage', 'adjustment'])


/** One laundry company. Everything it owns hangs below it, and nothing crosses over. */
export const businesses = pgTable("businesses", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	/** Part of the link that employees use to ask to join. */
	joinCode: text("join_code").notNull().unique("businesses_join_code_key"),
	registrationOpen: boolean("registration_open").default(true).notNull(),
	suspendedAt: timestamp("suspended_at", { withTimezone: true, mode: 'date' }),
	createdAt,
	updatedAt,
});

/** A branch. Customers, orders, packages, stock, and money belong to one branch. */
export const shops = pgTable("shops", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	businessId: uuid("business_id").notNull().references(() => businesses.id),
	/** Short public code used in the address of every shop screen. */
	code: text().notNull().unique("shops_code_key"),
	name: text().notNull(),
	address: text(),
	whatsapp: text().notNull(),
	timeZone: text("time_zone").default('Asia/Jakarta').notNull(),
	googleReviewUrl: text("google_review_url"),
	feedbackVoucherEnabled: boolean("feedback_voucher_enabled").default(false).notNull(),
	feedbackVoucherAmount: integer("feedback_voucher_amount"),
	feedbackVoucherValidDays: smallint("feedback_voucher_valid_days"),
	inactiveAfterDays: smallint("inactive_after_days").default(60).notNull(),
	reminderCooldownDays: smallint("reminder_cooldown_days").default(30).notNull(),
	reminderMessage: text("reminder_message"),
	reminderVoucherEnabled: boolean("reminder_voucher_enabled").default(false).notNull(),
	reminderVoucherAmount: integer("reminder_voucher_amount").default(10000),
	reminderVoucherValidDays: smallint("reminder_voucher_valid_days").default(30),
	/** Null means the default text in modules/shops/messages.ts. */
	messageSaved: text("message_saved"),
	messageReady: text("message_ready"),
	messageCompleted: text("message_completed"),
	shelves: text().array().default(sql`'{A1,A2,A3,A4,B1,B2,B3,B4}'::text[]`).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	unique("shops_business_id_id_key").on(table.businessId, table.id),
	unique("shops_business_id_name_key").on(table.businessId, table.name),
	check("shops_inactive_after_days_check", sql`inactive_after_days > 0`),
	check("shops_reminder_cooldown_days_check", sql`reminder_cooldown_days > 0`),
	check("shops_reminder_voucher_amount_check", sql`reminder_voucher_amount > 0`),
	check("shops_reminder_voucher_valid_days_check", sql`reminder_voucher_valid_days > 0`),
	check("shops_reminder_voucher_check", sql`(NOT reminder_voucher_enabled) OR ((reminder_voucher_amount IS NOT NULL) AND (reminder_voucher_valid_days IS NOT NULL))`),
	check("shops_feedback_voucher_amount_check", sql`feedback_voucher_amount > 0`),
	check("shops_feedback_voucher_valid_days_check", sql`feedback_voucher_valid_days > 0`),
	check("shops_check", sql`(NOT feedback_voucher_enabled) OR ((feedback_voucher_amount IS NOT NULL) AND (feedback_voucher_valid_days IS NOT NULL))`),
]);

export const employees = pgTable("employees", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	businessId: uuid("business_id").notNull().references(() => businesses.id),
	name: text().notNull(),
	role: employeeRole().notNull(),
	email: text().notNull(),
	passwordHash: text("password_hash").notNull(),
	/** Only for an account made from the terminal, with a temporary password. */
	mustChangePassword: boolean("must_change_password").default(false).notNull(),
	totpSecretEncrypted: bytea("totp_secret_encrypted"),
	/** Shown as a QR code, and waiting for the first code. */
	totpPendingSecretEncrypted: bytea("totp_pending_secret_encrypted"),
	totpEnabledAt: timestamp("totp_enabled_at", { withTimezone: true, mode: 'date' }),
	totpLastStep: bigint("totp_last_step", { mode: "number" }),
	failedLoginAttempts: smallint("failed_login_attempts").default(0).notNull(),
	lockedUntil: timestamp("locked_until", { withTimezone: true, mode: 'date' }),
	isActive: boolean("is_active").default(true).notNull(),
	passwordChangedAt: timestamp("password_changed_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	lastLoginAt: timestamp("last_login_at", { withTimezone: true, mode: 'date' }),
	/** Null while the account waits: for an owner, or for a new owner to open the email link. */
	approvedAt: timestamp("approved_at", { withTimezone: true, mode: 'date' }),
	createdAt,
	updatedAt,
}, (table) => [
	unique("employees_business_id_id_key").on(table.businessId, table.id),
	unique("employees_email_key").on(table.email),
	check("employees_email_check", sql`email = lower(email)`),
	check("employees_check", sql`(totp_enabled_at IS NULL) OR (totp_secret_encrypted IS NOT NULL)`),
]);

/** Which branches a cashier or operator works in. Owners reach every branch without a row here. */
export const employeeShops = pgTable("employee_shops", {
	businessId: uuid("business_id").notNull(),
	employeeId: uuid("employee_id").notNull(),
	shopId: uuid("shop_id").notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	primaryKey({ name: "employee_shops_pkey", columns: [table.employeeId, table.shopId] }),
	foreignKey({
			columns: [table.businessId, table.employeeId],
			foreignColumns: [employees.businessId, employees.id],
			name: "employee_shops_employee_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.businessId, table.shopId],
			foreignColumns: [shops.businessId, shops.id],
			name: "employee_shops_shop_id_fkey"
		}),
]);

/** One-time links for choosing a new password. Only the hash is stored. */
export const passwordResets = pgTable("password_resets", {
	tokenHash: text("token_hash").primaryKey().notNull(),
	employeeId: uuid("employee_id").notNull().references(() => employees.id),
	/** The owner who made the link, or null when it was requested by email. */
	createdBy: uuid("created_by").references(() => employees.id),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'date' }).notNull(),
	usedAt: timestamp("used_at", { withTimezone: true, mode: 'date' }),
	createdAt,
	updatedAt,
}, (table) => [
	index("password_resets_employee_idx").on(table.employeeId, table.createdAt),
]);

export const recoveryCodes = pgTable("recovery_codes", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	employeeId: uuid("employee_id").notNull(),
	codeHash: text("code_hash").notNull(),
	usedAt: timestamp("used_at", { withTimezone: true, mode: 'date' }),
	createdAt,
	updatedAt,
}, (table) => [
	index("recovery_codes_employee_idx").using("btree", table.employeeId.asc().nullsLast()),
	foreignKey({
			columns: [table.employeeId],
			foreignColumns: [employees.id],
			name: "recovery_codes_employee_id_fkey"
		}),
	unique("recovery_codes_code_hash_key").on(table.codeHash),
]);

export const sessions = pgTable("sessions", {
	tokenHash: text("token_hash").primaryKey().notNull(),
	/** Names a session on the screen without giving away its token. */
	id: uuid().defaultRandom().notNull().unique("sessions_id_key"),
	employeeId: uuid("employee_id").notNull(),
	userAgent: text("user_agent"),
	twoFactorVerifiedAt: timestamp("two_factor_verified_at", { withTimezone: true, mode: 'date' }),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'date' }).notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	index("sessions_employee_idx").using("btree", table.employeeId.asc().nullsLast()),
	foreignKey({
			columns: [table.employeeId],
			foreignColumns: [employees.id],
			name: "sessions_employee_id_fkey"
		}),
]);

/** One row per open weekday (ISO: 1 is Monday). A missing day means the branch is closed. */
export const shopOpeningHours = pgTable("shop_opening_hours", {
	shopId: uuid("shop_id").notNull().references(() => shops.id),
	weekday: smallint().notNull(),
	opensAt: time("opens_at").notNull(),
	closesAt: time("closes_at").notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	primaryKey({ name: "shop_opening_hours_pkey", columns: [table.shopId, table.weekday] }),
	check("shop_opening_hours_weekday_check", sql`weekday BETWEEN 1 AND 7`),
	check("shop_opening_hours_check", sql`closes_at > opens_at`),
]);

/** The company's list of services. Prices live in shop_services. */
export const services = pgTable("services", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	businessId: uuid("business_id").notNull().references(() => businesses.id),
	name: text().notNull(),
	unit: serviceUnit().notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	unique("services_business_id_id_key").on(table.businessId, table.id),
]);

/** What one branch offers, at its own price. */
export const shopServices = pgTable("shop_services", {
	businessId: uuid("business_id").notNull(),
	shopId: uuid("shop_id").notNull(),
	serviceId: uuid("service_id").notNull(),
	price: integer().notNull(),
	turnaroundDays: smallint("turnaround_days").notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	primaryKey({ name: "shop_services_pkey", columns: [table.shopId, table.serviceId] }),
	foreignKey({
			columns: [table.businessId, table.shopId],
			foreignColumns: [shops.businessId, shops.id],
			name: "shop_services_shop_id_fkey"
		}),
	foreignKey({
			columns: [table.businessId, table.serviceId],
			foreignColumns: [services.businessId, services.id],
			name: "shop_services_service_id_fkey"
		}),
	check("shop_services_price_check", sql`price >= 0`),
	check("shop_services_turnaround_days_check", sql`turnaround_days >= 0`),
]);

export const promotions = pgTable("promotions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	shopId: uuid("shop_id").notNull().references(() => shops.id),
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
	unique("promotions_shop_id_id_key").on(table.shopId, table.id),
	foreignKey({
			columns: [table.shopId, table.serviceId],
			foreignColumns: [shopServices.shopId, shopServices.serviceId],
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
	shopId: uuid("shop_id").notNull().references(() => shops.id),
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
	unique("packages_shop_id_id_key").on(table.shopId, table.id),
	foreignKey({
			columns: [table.shopId, table.serviceId],
			foreignColumns: [shopServices.shopId, shopServices.serviceId],
			name: "packages_service_id_fkey"
		}),
	check("packages_quantity_check", sql`quantity > (0)::numeric`),
	check("packages_price_check", sql`price >= 0`),
	check("packages_valid_days_check", sql`valid_days > 0`),
]);

export const dailyOrderCounters = pgTable("daily_order_counters", {
	shopId: uuid("shop_id").notNull().references(() => shops.id),
	orderDate: date("order_date").notNull(),
	lastNumber: integer("last_number").notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	primaryKey({ name: "daily_order_counters_pkey", columns: [table.shopId, table.orderDate] }),
]);

export const customers = pgTable("customers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	shopId: uuid("shop_id").notNull().references(() => shops.id),
	name: text().notNull(),
	/** Null only after the customer's personal data has been erased. */
	whatsapp: text(),
	notes: text(),
	acceptsReminders: boolean("accepts_reminders").default(true).notNull(),
	anonymizedAt: timestamp("anonymized_at", { withTimezone: true, mode: 'date' }),
	createdAt,
	updatedAt,
}, (table) => [
	unique("customers_shop_id_id_key").on(table.shopId, table.id),
	unique("customers_shop_id_whatsapp_key").on(table.shopId, table.whatsapp),
	check("customers_anonymized_check", sql`(anonymized_at IS NULL) = (whatsapp IS NOT NULL)`),
	check("customers_erased_check", sql`(anonymized_at IS NULL) OR ((notes IS NULL) AND (NOT accepts_reminders))`),
]);

/** One row each time a cashier opens WhatsApp with a win-back message. */
export const customerReminders = pgTable("customer_reminders", {
	/** Generated on the phone, prevents duplicate reminders. */
	id: uuid().primaryKey().notNull(),
	shopId: uuid("shop_id").notNull().references(() => shops.id),
	customerId: uuid("customer_id").notNull(),
	openedAt: timestamp("opened_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	/** Null only for reminders from before phase 2, when the sender was not stored. */
	openedBy: uuid("opened_by").references(() => employees.id),
	createdAt,
	updatedAt,
}, (table) => [
	unique("customer_reminders_shop_id_id_key").on(table.shopId, table.id),
	index("customer_reminders_shop_idx").on(table.shopId, table.openedAt),
	foreignKey({
			columns: [table.shopId, table.customerId],
			foreignColumns: [customers.shopId, customers.id],
			name: "customer_reminders_customer_id_fkey"
		}),
	index("customer_reminders_customer_idx").on(table.customerId, table.openedAt),
]);

export const orders = pgTable("orders", {
	id: uuid().primaryKey().notNull(),
	shopId: uuid("shop_id").notNull().references(() => shops.id),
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
	unique("orders_shop_id_id_key").on(table.shopId, table.id),
	index("orders_active_idx").using("btree", table.shopId, table.status.asc().nullsLast(), table.dueAt.asc().nullsLast()).where(sql`((status <> 'completed'::order_status) AND (cancelled_at IS NULL))`),
	index("orders_customer_idx").using("btree", table.customerId.asc().nullsLast()),
	foreignKey({
			columns: [table.shopId, table.customerId],
			foreignColumns: [customers.shopId, customers.id],
			name: "orders_customer_id_fkey"
		}),
	foreignKey({
			columns: [table.shopId, table.promotionId],
			foreignColumns: [promotions.shopId, promotions.id],
			name: "orders_promotion_id_fkey"
		}),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [employees.id],
			name: "orders_created_by_fkey"
		}),
	unique("orders_shop_id_order_date_daily_number_key").on(table.shopId, table.orderDate, table.dailyNumber),
	unique("orders_tracking_code_key").on(table.trackingCode),
	check("orders_tracking_code_check", sql`length(tracking_code) >= 22`),
	check("orders_bag_count_check", sql`bag_count > 0`),
	check("orders_discount_amount_check", sql`discount_amount >= 0`),
	check("orders_check", sql`(cancelled_at IS NULL) = (cancel_reason IS NULL)`),
	check("orders_check1", sql`(status = 'completed'::order_status) = (completed_at IS NOT NULL)`),
]);

export const orderItems = pgTable("order_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	shopId: uuid("shop_id").notNull().references(() => shops.id),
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
	unique("order_items_shop_id_id_key").on(table.shopId, table.id),
	index("order_items_order_idx").using("btree", table.orderId.asc().nullsLast()),
	foreignKey({
			columns: [table.shopId, table.orderId],
			foreignColumns: [orders.shopId, orders.id],
			name: "order_items_order_id_fkey"
		}),
	foreignKey({
			columns: [table.shopId, table.serviceId],
			foreignColumns: [shopServices.shopId, shopServices.serviceId],
			name: "order_items_service_id_fkey"
		}),
	foreignKey({
			columns: [table.shopId, table.packageId],
			foreignColumns: [packages.shopId, packages.id],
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
	shopId: uuid("shop_id").notNull().references(() => shops.id),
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
	index("payments_order_idx").using("btree", table.orderId.asc().nullsLast()),
	index("payments_paid_at_idx").using("btree", table.shopId, table.paidAt.asc().nullsLast()),
	foreignKey({
			columns: [table.shopId, table.orderId],
			foreignColumns: [orders.shopId, orders.id],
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
	shopId: uuid("shop_id").notNull().references(() => shops.id),
	customerId: uuid("customer_id").notNull(),
	packageId: uuid("package_id").notNull(),
	orderItemId: uuid("order_item_id").notNull(),
	quantity: numeric({ precision: 6, scale:  1 }).notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'date' }).notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	unique("customer_packages_shop_id_id_key").on(table.shopId, table.id),
	index("customer_packages_customer_idx").using("btree", table.customerId.asc().nullsLast()),
	foreignKey({
			columns: [table.shopId, table.customerId],
			foreignColumns: [customers.shopId, customers.id],
			name: "customer_packages_customer_id_fkey"
		}),
	foreignKey({
			columns: [table.shopId, table.packageId],
			foreignColumns: [packages.shopId, packages.id],
			name: "customer_packages_package_id_fkey"
		}),
	foreignKey({
			columns: [table.shopId, table.orderItemId],
			foreignColumns: [orderItems.shopId, orderItems.id],
			name: "customer_packages_order_item_id_fkey"
		}),
	unique("customer_packages_order_item_id_key").on(table.orderItemId),
	check("customer_packages_quantity_check", sql`quantity > (0)::numeric`),
]);

export const packageUsages = pgTable("package_usages", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	shopId: uuid("shop_id").notNull().references(() => shops.id),
	customerPackageId: uuid("customer_package_id").notNull(),
	orderId: uuid("order_id").notNull(),
	quantity: numeric({ precision: 6, scale:  1 }).notNull(),
	coveredAmount: integer("covered_amount").notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	index("package_usages_order_idx").using("btree", table.orderId.asc().nullsLast()),
	foreignKey({
			columns: [table.shopId, table.customerPackageId],
			foreignColumns: [customerPackages.shopId, customerPackages.id],
			name: "package_usages_customer_package_id_fkey"
		}),
	foreignKey({
			columns: [table.shopId, table.orderId],
			foreignColumns: [orders.shopId, orders.id],
			name: "package_usages_order_id_fkey"
		}),
	unique("package_usages_customer_package_id_order_id_key").on(table.customerPackageId, table.orderId),
	check("package_usages_quantity_check", sql`quantity > (0)::numeric`),
	check("package_usages_covered_amount_check", sql`covered_amount >= 0`),
]);

export const orderStatusEvents = pgTable("order_status_events", {
	id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity({ name: "order_status_events_id_seq", startWith: 1, increment: 1, minValue: 1, maxValue: "9223372036854775807", cache: 1 }),
	shopId: uuid("shop_id").notNull().references(() => shops.id),
	orderId: uuid("order_id").notNull(),
	status: orderStatus().notNull(),
	occurredAt: timestamp("occurred_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	changedBy: uuid("changed_by").notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	index("order_status_events_order_idx").using("btree", table.orderId.asc().nullsLast(), table.occurredAt.asc().nullsLast()),
	foreignKey({
			columns: [table.shopId, table.orderId],
			foreignColumns: [orders.shopId, orders.id],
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
	shopId: uuid("shop_id").notNull().references(() => shops.id),
	orderId: uuid("order_id").notNull(),
	rating: smallint().notNull(),
	topics: text().array().default(sql`'{}'::text[]`).notNull(),
	comment: text(),
	submittedAt: timestamp("submitted_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: 'date' }),
	resolvedBy: uuid("resolved_by"),
	createdAt,
	updatedAt,
}, (table) => [
	index("feedback_follow_up_idx").using("btree", table.submittedAt.asc().nullsLast()).where(sql`((rating <= 2) AND (resolved_at IS NULL))`),
	foreignKey({
			columns: [table.shopId, table.orderId],
			foreignColumns: [orders.shopId, orders.id],
			name: "feedback_order_id_fkey"
		}),
	foreignKey({
			columns: [table.resolvedBy],
			foreignColumns: [employees.id],
			name: "feedback_resolved_by_fkey"
		}),
	unique("feedback_order_id_key").on(table.orderId),
	unique("feedback_shop_id_id_key").on(table.shopId, table.id),
	check("feedback_rating_check", sql`(rating >= 1) AND (rating <= 5)`),
	check("feedback_topics_check", sql`topics <@ ARRAY['cleanliness'::text, 'scent'::text, 'punctuality'::text, 'service'::text]`),
	check("feedback_comment_check", sql`length(comment) <= 1000`),
]);

export const expenses = pgTable("expenses", {
	id: uuid().primaryKey().notNull(),
	shopId: uuid("shop_id").notNull().references(() => shops.id),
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
	unique("expenses_shop_id_id_key").on(table.shopId, table.id),
	index("expenses_spent_on_idx").using("btree", table.shopId, table.spentOn.asc().nullsLast()),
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
	shopId: uuid("shop_id").notNull().references(() => shops.id),
	customerId: uuid("customer_id").notNull(),
	/** A voucher comes from exactly one source: a feedback or a reminder. */
	feedbackId: uuid("feedback_id"),
	reminderId: uuid("reminder_id"),
	amount: integer().notNull(),
	issuedAt: timestamp("issued_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'date' }).notNull(),
	redeemedOrderId: uuid("redeemed_order_id"),
	redeemedAt: timestamp("redeemed_at", { withTimezone: true, mode: 'date' }),
	createdAt,
	updatedAt,
}, (table) => [
	index("vouchers_available_idx").using("btree", table.customerId.asc().nullsLast(), table.expiresAt.asc().nullsLast()).where(sql`(redeemed_order_id IS NULL)`),
	foreignKey({
			columns: [table.shopId, table.customerId],
			foreignColumns: [customers.shopId, customers.id],
			name: "vouchers_customer_id_fkey"
		}),
	foreignKey({
			columns: [table.shopId, table.feedbackId],
			foreignColumns: [feedback.shopId, feedback.id],
			name: "vouchers_feedback_id_fkey"
		}),
	foreignKey({
			columns: [table.shopId, table.reminderId],
			foreignColumns: [customerReminders.shopId, customerReminders.id],
			name: "vouchers_reminder_id_fkey"
		}),
	foreignKey({
			columns: [table.shopId, table.redeemedOrderId],
			foreignColumns: [orders.shopId, orders.id],
			name: "vouchers_redeemed_order_id_fkey"
		}),
	unique("vouchers_feedback_id_key").on(table.feedbackId),
	// The feedback discount is given once per registered number. Reminders may bring more.
	uniqueIndex("vouchers_feedback_once_key").on(table.customerId).where(sql`(feedback_id IS NOT NULL)`),
	unique("vouchers_reminder_id_key").on(table.reminderId),
	check("vouchers_source_check", sql`num_nonnulls(feedback_id, reminder_id) = 1`),
	unique("vouchers_redeemed_order_id_key").on(table.redeemedOrderId),
	check("vouchers_amount_check", sql`amount > 0`),
	check("vouchers_check", sql`expires_at > issued_at`),
	check("vouchers_check1", sql`(redeemed_order_id IS NULL) = (redeemed_at IS NULL)`),
]);

export const supplies = pgTable("supplies", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	shopId: uuid("shop_id").notNull().references(() => shops.id),
	name: text().notNull(),
	unit: text().notNull(),
	lowStockThreshold: numeric("low_stock_threshold", { precision: 10, scale:  2 }).default('0').notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	unique("supplies_shop_id_id_key").on(table.shopId, table.id),
	unique("supplies_shop_id_name_key").on(table.shopId, table.name),
	check("supplies_low_stock_threshold_check", sql`low_stock_threshold >= (0)::numeric`),
]);

export const supplyMovements = pgTable("supply_movements", {
	id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity({ name: "supply_movements_id_seq", startWith: 1, increment: 1, minValue: 1, maxValue: "9223372036854775807", cache: 1 }),
	shopId: uuid("shop_id").notNull().references(() => shops.id),
	supplyId: uuid("supply_id").notNull(),
	kind: supplyMovementKind().notNull(),
	quantity: numeric({ precision: 10, scale:  2 }).notNull(),
	expenseId: uuid("expense_id"),
	occurredAt: timestamp("occurred_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	recordedBy: uuid("recorded_by").notNull(),
	createdAt,
	updatedAt,
}, (table) => [
	index("supply_movements_supply_idx").using("btree", table.supplyId.asc().nullsLast()),
	foreignKey({
			columns: [table.shopId, table.supplyId],
			foreignColumns: [supplies.shopId, supplies.id],
			name: "supply_movements_supply_id_fkey"
		}),
	foreignKey({
			columns: [table.shopId, table.expenseId],
			foreignColumns: [expenses.shopId, expenses.id],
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
	businessId: uuid("business_id").notNull().references(() => businesses.id),
	shopId: uuid("shop_id").references(() => shops.id),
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

export const orderBalances = pgView("order_balances", {	shopId: uuid("shop_id"),
	orderId: uuid("order_id"),
	subtotal: integer(),
	discountAmount: integer("discount_amount"),
	packageCovered: integer("package_covered"),
	total: integer(),
	paid: integer(),
	balanceDue: integer("balance_due"),
}).as(sql`SELECT o.shop_id, o.id AS order_id, i.subtotal, o.discount_amount, COALESCE(u.covered, 0) AS package_covered, i.subtotal - o.discount_amount - COALESCE(u.covered, 0) AS total, COALESCE(p.paid, 0) AS paid, i.subtotal - o.discount_amount - COALESCE(u.covered, 0) - COALESCE(p.paid, 0) AS balance_due FROM orders o JOIN ( SELECT order_items.order_id, sum(order_items.subtotal)::integer AS subtotal FROM order_items GROUP BY order_items.order_id) i ON i.order_id = o.id LEFT JOIN ( SELECT package_usages.order_id, sum(package_usages.covered_amount)::integer AS covered FROM package_usages GROUP BY package_usages.order_id) u ON u.order_id = o.id LEFT JOIN ( SELECT payments.order_id, sum(payments.amount)::integer AS paid FROM payments WHERE payments.voided_at IS NULL GROUP BY payments.order_id) p ON p.order_id = o.id`);

export const supplyLevels = pgView("supply_levels", {	shopId: uuid("shop_id"),
	supplyId: uuid("supply_id"),
	onHand: numeric("on_hand"),
	isLow: boolean("is_low"),
}).as(sql`SELECT s.shop_id, s.id AS supply_id, COALESCE(sum(m.quantity), 0::numeric) AS on_hand, COALESCE(sum(m.quantity), 0::numeric) <= s.low_stock_threshold AS is_low FROM supplies s LEFT JOIN (SELECT sm.supply_id, sm.quantity FROM supply_movements sm LEFT JOIN expenses e ON e.id = sm.expense_id WHERE e.voided_at IS NULL) m ON m.supply_id = s.id GROUP BY s.id`);

export const customerPackageBalances = pgView("customer_package_balances", {	shopId: uuid("shop_id"),
	customerPackageId: uuid("customer_package_id"),
	customerId: uuid("customer_id"),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'date' }),
	remaining: numeric(),
}).as(sql`SELECT c.shop_id, c.id AS customer_package_id, c.customer_id, c.expires_at, c.quantity - COALESCE(sum(u.quantity) FILTER (WHERE o.cancelled_at IS NULL), 0::numeric) AS remaining FROM customer_packages c JOIN order_items i ON i.id = c.order_item_id JOIN orders sold ON sold.id = i.order_id AND sold.cancelled_at IS NULL LEFT JOIN package_usages u ON u.customer_package_id = c.id LEFT JOIN orders o ON o.id = u.order_id GROUP BY c.id`);

/** Cancelled orders do not count as a visit. */
export const customerActivity = pgView("customer_activity", {	shopId: uuid("shop_id"),
	customerId: uuid("customer_id"),
	orderCount: integer("order_count"),
	lastOrderDate: date("last_order_date"),
	hasOpenOrder: boolean("has_open_order"),
	totalPaid: bigint("total_paid", { mode: "number" }),
}).as(sql`SELECT c.shop_id, c.id AS customer_id, count(o.id)::integer AS order_count, max(o.order_date) AS last_order_date, COALESCE(bool_or(o.status <> 'completed'::order_status), false) AS has_open_order, COALESCE(sum(b.paid), 0)::bigint AS total_paid FROM customers c LEFT JOIN orders o ON o.customer_id = c.id AND o.cancelled_at IS NULL LEFT JOIN ( SELECT payments.order_id, sum(payments.amount) AS paid FROM payments WHERE payments.voided_at IS NULL GROUP BY payments.order_id) b ON b.order_id = o.id GROUP BY c.id`);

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

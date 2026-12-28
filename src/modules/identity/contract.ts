import { z } from "zod";
import { phoneSchema } from "@/shared/lib/phone-schema";

export const employeeRoleSchema = z.enum(["owner", "cashier", "operator"]);
export type EmployeeRole = z.infer<typeof employeeRoleSchema>;

const emailSchema = z
  .string("Isi email.")
  .trim()
  .toLowerCase()
  .pipe(z.email("Email belum benar.").max(200));

const label = (message: string) => z.string(message).trim().min(1, message).max(80);

export const PASSWORD_MIN_LENGTH = 10;
/** Length matters more than symbols, so there are no composition rules. */
const newPassword = z
  .string("Isi kata sandi.")
  .min(PASSWORD_MIN_LENGTH, `Kata sandi minimal ${PASSWORD_MIN_LENGTH} huruf atau angka.`)
  .max(200, "Kata sandi terlalu panjang.");
const knownPassword = z.string("Isi kata sandi Anda.").min(1, "Isi kata sandi Anda.").max(200);

// --- Signing in

export const loginInput = z.object({ email: emailSchema, password: knownPassword });
export type LoginInput = z.input<typeof loginInput>;

export const verifyInput = z.object({
  code: z.string().regex(/^\d{6}$/, "Isi enam angka dari Google Authenticator."),
});
export type VerifyInput = z.infer<typeof verifyInput>;

export const RECOVERY_CODE_LENGTH = 10;
/** Accepts lower case, spaces, and dashes, because people copy these from paper. */
const cleanCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");

export const recoverInput = z.object({
  code: z
    .string()
    .max(40)
    .transform(cleanCode)
    .refine((value) => value.length === RECOVERY_CODE_LENGTH, "Isi 10 huruf dan angka."),
});
export type RecoverInput = z.output<typeof recoverInput>;

// --- Registering

export const shopDetailsSchema = z.object({
  name: label("Isi nama cabang."),
  whatsapp: phoneSchema,
});

/** A new laundry. Its first branch gets the same name. It opens after the link in the email, which proves the address. */
export const registerBusinessInput = z.object({
  businessName: label("Isi nama laundry."),
  whatsapp: phoneSchema,
  name: label("Isi nama Anda."),
  email: emailSchema,
  password: newPassword,
});
export type RegisterBusinessInput = z.output<typeof registerBusinessInput>;

/** An employee asking to join an existing laundry. */
export const joinInput = z.object({
  joinCode: z.string().max(40),
  name: label("Isi nama Anda."),
  email: emailSchema,
  password: newPassword,
});
export type JoinInput = z.output<typeof joinInput>;

const token = z.string().min(1, "Tautan tidak lengkap. Buka lagi dari pesannya.").max(100);
export const confirmRegistrationInput = z.object({ token, password: knownPassword });
export type ConfirmRegistrationInput = z.infer<typeof confirmRegistrationInput>;

// --- Passwords and two-step verification

export const requestResetInput = z.object({ email: emailSchema });
export const setPasswordInput = z.object({ token, password: newPassword });
export type SetPasswordInput = z.infer<typeof setPasswordInput>;

export const changePasswordInput = z.object({ password: newPassword });
export type ChangePasswordInput = z.infer<typeof changePasswordInput>;
export const changeOwnPasswordInput = changePasswordInput.extend({ current: knownPassword });
export type ChangeOwnPasswordInput = z.infer<typeof changeOwnPasswordInput>;

export const twoFactorSetupSchema = z.object({
  /** Opens Google Authenticator on the same phone. */
  uri: z.string(),
  qr: z.string(),
  secret: z.string(),
});
export type TwoFactorSetup = z.infer<typeof twoFactorSetupSchema>;

export const disableTwoFactorInput = z.object({
  password: knownPassword,
  /** Six digits, or a recovery code when the phone is gone. */
  code: z
    .string()
    .max(40)
    .transform(cleanCode)
    .refine(
      (value) => /^\d{6}$/.test(value) || value.length === RECOVERY_CODE_LENGTH,
      "Isi enam angka, atau satu kode cadangan.",
    ),
});
export type DisableTwoFactorInput = z.output<typeof disableTwoFactorInput>;

export const accountSchema = z.object({
  name: z.string(),
  email: z.string(),
  role: employeeRoleSchema,
  businessName: z.string(),
  passwordChangedAt: z.iso.datetime(),
  twoFactorEnabled: z.boolean(),
  recoveryCodesLeft: z.int(),
  sessions: z.array(
    z.object({
      id: z.uuid(),
      device: z.string(),
      signedInAt: z.iso.datetime(),
      isCurrent: z.boolean(),
    }),
  ),
});
export type Account = z.infer<typeof accountSchema>;

// --- The team

const access = z.object({
  role: employeeRoleSchema,
  /** Ignored for owners, who reach every branch. */
  shopIds: z.array(z.uuid()).max(200),
});
export const employeeAccessInput = access.extend({ id: z.uuid() });
export type EmployeeAccessInput = z.infer<typeof employeeAccessInput>;

export const memberSchema = access.extend({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  isActive: z.boolean(),
  twoFactorEnabled: z.boolean(),
  lastLoginAt: z.iso.datetime().nullable(),
  /** The person looking at the list. Their own account is changed elsewhere. */
  isSelf: z.boolean(),
});
export type Member = z.infer<typeof memberSchema>;

export const teamSchema = z.object({
  businessName: z.string(),
  joinLink: z.string(),
  registrationOpen: z.boolean(),
  shops: z.array(z.object({ id: z.uuid(), name: z.string() })),
  pending: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      email: z.string(),
      requestedAt: z.iso.datetime(),
    }),
  ),
  members: z.array(memberSchema),
});
export type Team = z.infer<typeof teamSchema>;

/** Shown to the owner once. Only its hash is stored. */
export const passwordLinkSchema = z.object({ link: z.url(), minutes: z.int() });

// --- What happened

export const accountActionSchema = z.enum([
  "business_registered",
  "employee_created",
  "employee_approved",
  "employee_rejected",
  "role_changed",
  "shops_changed",
  "employee_deactivated",
  "employee_activated",
  "registration_opened",
  "registration_closed",
  "join_link_changed",
  "password_reset",
  "password_link_created",
  "password_changed",
  "session_ended",
  "two_factor_reset",
  "two_factor_enabled",
  "two_factor_disabled",
  "recovery_code_used",
  "shop_created",
  "shop_updated",
  "opening_hours_changed",
  "service_changed",
  "reminder_settings_changed",
  "customer_erased",
]);
export type AccountAction = z.infer<typeof accountActionSchema>;

export const orderActionSchema = z.enum([
  "order_created",
  "status_changed",
  "order_held",
  "order_released",
  "order_cancelled",
  "payment_received",
  "payment_voided",
]);
export type OrderAction = z.infer<typeof orderActionSchema>;

export const activityActionSchema = z.enum([
  ...accountActionSchema.options,
  ...orderActionSchema.options,
]);
export type ActivityAction = z.infer<typeof activityActionSchema>;

/** Only what the activity list shows. Never names, phone numbers, or codes. */
export const activityDetailsSchema = z.object({
  role: employeeRoleSchema.optional(),
  previousRole: employeeRoleSchema.optional(),
  amount: z.int().optional(),
  method: z.string().optional(),
  status: z.string().optional(),
});
export type ActivityDetails = z.infer<typeof activityDetailsSchema>;

export const activitySchema = z.array(
  z.object({
    id: z.int(),
    action: activityActionSchema,
    actorName: z.string(),
    /** The employee an account change is about, or null. */
    subjectName: z.string().nullable(),
    /** The order the activity is about, or null. */
    orderNumber: z.string().nullable(),
    /** The branch it happened in, or null for the whole laundry. */
    shopName: z.string().nullable(),
    details: activityDetailsSchema,
    occurredAt: z.iso.datetime(),
  }),
);
export type Activity = z.infer<typeof activitySchema>[number];

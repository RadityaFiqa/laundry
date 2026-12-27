import { z } from "zod";

export const employeeRoleSchema = z.enum(["owner", "cashier", "operator"]);
export type EmployeeRole = z.infer<typeof employeeRoleSchema>;

const emailSchema = z
  .string("Isi email.")
  .trim()
  .toLowerCase()
  .pipe(z.email("Email belum benar.").max(200));

export const loginInput = z.object({
  email: emailSchema,
  password: z.string("Isi kata sandi Anda.").min(1, "Isi kata sandi Anda.").max(200),
});
export type LoginInput = z.input<typeof loginInput>;

export const verifyInput = z.object({
  code: z.string().regex(/^\d{6}$/, "Isi enam angka dari Google Authenticator."),
});
export type VerifyInput = z.infer<typeof verifyInput>;

export const RECOVERY_CODE_LENGTH = 10;

/** Accepts lower case, spaces, and dashes, because people copy these from paper. */
export const recoverInput = z.object({
  code: z
    .string()
    .max(40)
    .transform((value) => value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
    .refine((value) => value.length === RECOVERY_CODE_LENGTH, "Isi 10 huruf dan angka."),
});
export type RecoverInput = z.output<typeof recoverInput>;

export const PASSWORD_MIN_LENGTH = 10;

export const changePasswordInput = z.object({
  password: z
    .string()
    .min(PASSWORD_MIN_LENGTH, `Kata sandi minimal ${PASSWORD_MIN_LENGTH} huruf atau angka.`)
    .max(200),
});
export type ChangePasswordInput = z.infer<typeof changePasswordInput>;

export const changeOwnPasswordInput = changePasswordInput.extend({ current: z.string().max(200) });
export type ChangeOwnPasswordInput = z.infer<typeof changeOwnPasswordInput>;

export const twoFactorSetupSchema = z.object({
  /** Opens Google Authenticator on the same phone. */
  uri: z.string(),
  qr: z.string(),
  secret: z.string(),
});
export type TwoFactorSetup = z.infer<typeof twoFactorSetupSchema>;

export const createEmployeeInput = z.object({
  name: z.string().trim().min(1, "Isi nama karyawan.").max(80),
  email: emailSchema,
  role: employeeRoleSchema,
});
export type CreateEmployeeInput = z.output<typeof createEmployeeInput>;

export const employeeListSchema = z.array(
  z.object({
    id: z.uuid(),
    name: z.string(),
    email: z.string(),
    role: employeeRoleSchema,
    isActive: z.boolean(),
    twoFactorEnabled: z.boolean(),
    /** The person looking at the list. Their own account is changed elsewhere. */
    isSelf: z.boolean(),
  }),
);
export type EmployeeItem = z.infer<typeof employeeListSchema>[number];

/** Shown to the owner once. Only its hash is stored. */
export const temporaryPasswordSchema = z.object({ temporaryPassword: z.string() });

export const accountActionSchema = z.enum([
  "employee_created",
  "role_changed",
  "employee_deactivated",
  "employee_activated",
  "password_reset",
  "password_changed",
  "two_factor_reset",
  "two_factor_enabled",
  "recovery_code_used",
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

export const activitySchema = z.object({
  timeZone: z.string(),
  changes: z.array(
    z.object({
      id: z.int(),
      action: activityActionSchema,
      actorName: z.string(),
      /** The employee an account change is about, or null. */
      subjectName: z.string().nullable(),
      /** The order the activity is about, or null. */
      orderNumber: z.string().nullable(),
      details: activityDetailsSchema,
      occurredAt: z.iso.datetime(),
    }),
  ),
});
export type Activity = z.infer<typeof activitySchema>["changes"][number];

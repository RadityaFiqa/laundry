ALTER TABLE "employees" ADD COLUMN "must_change_password" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "totp_pending_secret_encrypted" "bytea";
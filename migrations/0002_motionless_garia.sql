CREATE TABLE "addon_sessions" (
	"token" text PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"address" text NOT NULL,
	"sm8_access_token" text NOT NULL,
	"account_uuid" text NOT NULL,
	"measurement_id" integer,
	"expires_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"expires_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "company_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_name" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"abn" text DEFAULT '' NOT NULL,
	"license_number" text DEFAULT '' NOT NULL,
	"contact_email" text DEFAULT '' NOT NULL,
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "roof_purchases" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"address" text NOT NULL,
	"stripe_session_id" text NOT NULL,
	"stripe_payment_status" text DEFAULT 'pending' NOT NULL,
	"measurement_id" integer,
	"access_token" text NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "team_invitations" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"email" text NOT NULL,
	"token" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "team_invitations_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "teams" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"owner_id" integer NOT NULL,
	"measurements_used" integer DEFAULT 0,
	"measurements_limit" integer DEFAULT 50,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "measurements" ADD COLUMN "user_id" integer;--> statement-breakpoint
ALTER TABLE "measurements" ADD COLUMN "waste_factor" real;--> statement-breakpoint
ALTER TABLE "measurements" ADD COLUMN "imagery_date" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "is_admin" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "team_id" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "team_role" text;
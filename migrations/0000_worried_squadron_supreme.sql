CREATE TABLE "measurements" (
        "id" serial PRIMARY KEY NOT NULL,
        "job_id" text,
        "address" text NOT NULL,
        "total_sq_ft" integer NOT NULL,
        "pitch_data" jsonb NOT NULL,
        "diagram_url" text,
        "roof_geometry" jsonb,
        "roofing_breakdown" jsonb,
        "created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "users" (
        "id" serial PRIMARY KEY NOT NULL,
        "email" text NOT NULL,
        "password" text NOT NULL,
        "measurements_used" integer DEFAULT 0,
        "measurements_limit" integer DEFAULT 10,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now(),
        CONSTRAINT "users_email_unique" UNIQUE("email")
);

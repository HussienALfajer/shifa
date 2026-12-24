CREATE TABLE "doctor_photo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"bytes" bytea NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "doctor_photo_bytes_check" CHECK (octet_length("bytes") between 1 and 1000000)
);
--> statement-breakpoint
CREATE TABLE "doctor_profile" (
	"user_id" uuid PRIMARY KEY,
	"standing" text DEFAULT 'none' NOT NULL,
	"request" text,
	"approved_name" text,
	"approved_specialty" text,
	"verified_at" timestamp with time zone,
	"bio" text,
	"photo_id" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"last_command_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "doctor_profile_check" CHECK ("standing" in ('none', 'verified', 'stopped') and ("request" is null or "request" in ('in_review', 'returned')) and ("approved_specialty" is null or "approved_specialty" in ('general', 'dental', 'orthopedics')) and ("bio" is null or char_length("bio") between 1 and 500) and "version" >= 1),
	CONSTRAINT "doctor_profile_verified_check" CHECK ("standing" <> 'verified' or ("approved_name" is not null and "approved_specialty" is not null and "verified_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "doctor_verification" (
	"user_id" uuid PRIMARY KEY,
	"sent_name" text NOT NULL,
	"name_key" text NOT NULL,
	"sent_specialty" text NOT NULL,
	"sent_licence" text NOT NULL,
	"licence_key" text NOT NULL,
	"sent_licence_ends_on" date,
	"sent_at" timestamp with time zone NOT NULL,
	"sent_clinic_id" uuid NOT NULL,
	"sent_city_id" uuid,
	"approved_licence" text,
	"approved_licence_key" text,
	"approved_licence_ends_on" date,
	"decision" text,
	"decided_at" timestamp with time zone,
	"decided_by" uuid,
	"decided_by_name" text,
	"stop_reason" text,
	"opened_by" uuid,
	"opened_by_name" text,
	"opened_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"last_command_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "doctor_verification_sent_check" CHECK (char_length(btrim("sent_name")) between 1 and 120 and char_length("name_key") between 1 and 240 and "sent_specialty" in ('general', 'dental', 'orthopedics') and char_length(btrim("sent_licence")) between 1 and 40 and char_length("licence_key") between 1 and 40 and "version" >= 1),
	CONSTRAINT "doctor_verification_decision_check" CHECK (("decision" is null or "decision" in ('returned', 'approved', 'stopped', 'reopened')) and ("decision" is null) = ("decided_at" is null) and ("decision" is null) = ("decided_by" is null) and ("stop_reason" is null or char_length(btrim("stop_reason")) between 1 and 500))
);
--> statement-breakpoint
CREATE TABLE "public_address" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"address" text NOT NULL CONSTRAINT "public_address_address_key" UNIQUE,
	"clinic_id" uuid NOT NULL,
	"redirects_until" timestamp with time zone,
	"changed_at" timestamp with time zone,
	"change_reason" text,
	"command_id" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "public_address_check" CHECK ("address" ~ '^[a-z0-9]([a-z0-9-]{1,28})[a-z0-9]$' and ("redirects_until" is null) = ("changed_at" is null) and ("redirects_until" is null) = ("change_reason" is null))
);
--> statement-breakpoint
CREATE TABLE "published_clinic" (
	"clinic_id" uuid PRIMARY KEY,
	"content" jsonb NOT NULL,
	"built_at" timestamp with time zone NOT NULL,
	CONSTRAINT "published_clinic_content_check" CHECK (jsonb_typeof("content") = 'object' and octet_length("content"::text) <= 400000)
);
--> statement-breakpoint
CREATE TABLE "verification_paper" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"state" text DEFAULT 'uploading' NOT NULL,
	"note" text,
	"mime" text NOT NULL,
	"size" integer NOT NULL,
	"sha256" text NOT NULL,
	"received" integer DEFAULT 0 NOT NULL,
	"pages" integer,
	"key_id" text NOT NULL,
	"wrapped_key" bytea,
	"created_at" timestamp with time zone NOT NULL,
	"uploaded_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"delete_after" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "verification_paper_check" CHECK ("kind" in ('identity', 'degree', 'licence') and "state" in ('uploading', 'ready', 'in_review', 'accepted', 'returned', 'replaced') and "mime" in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf') and "size" between 1 and 10485760 and "received" between 0 and "size" and "sha256" ~ '^[0-9a-f]{64}$' and ("pages" is null or "pages" between 1 and 20) and ("note" is null or char_length(btrim("note")) between 1 and 300)),
	CONSTRAINT "verification_paper_state_check" CHECK (("state" in ('uploading', 'replaced') or ("received" = "size" and "pages" is not null and "uploaded_at" is not null)) and ("wrapped_key" is null) = ("deleted_at" is not null) and ("wrapped_key" is null or octet_length("wrapped_key") = 60))
);
--> statement-breakpoint
CREATE TABLE "branch_place_check" (
	"tenant_id" uuid,
	"branch_id" uuid,
	"state" text DEFAULT 'waiting' NOT NULL,
	"note" text,
	"branch_name" text NOT NULL,
	"city_id" uuid,
	"place" jsonb NOT NULL,
	"checked_place" jsonb,
	"changed_at" timestamp with time zone NOT NULL,
	"changed_by_name" text,
	"decided_at" timestamp with time zone,
	"decided_by" uuid,
	"decided_by_name" text,
	"version" integer DEFAULT 1 NOT NULL,
	"last_command_id" uuid,
	CONSTRAINT "branch_place_check_pkey" PRIMARY KEY("tenant_id","branch_id"),
	CONSTRAINT "branch_place_check_check" CHECK ("state" in ('waiting', 'checked', 'returned') and ("state" = 'returned') = ("note" is not null) and ("note" is null or char_length(btrim("note")) between 1 and 300) and ("state" = 'waiting' or "decided_at" is not null) and "version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "doctor_listing" (
	"tenant_id" uuid,
	"member_id" uuid,
	"number" integer NOT NULL,
	"agreed" boolean DEFAULT false NOT NULL,
	"agreed_at" timestamp with time zone,
	"fee_service_id" uuid,
	"hide_photo" boolean DEFAULT false NOT NULL,
	"hide_text" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "doctor_listing_pkey" PRIMARY KEY("tenant_id","member_id"),
	CONSTRAINT "doctor_listing_tenant_id_number_key" UNIQUE("tenant_id","number"),
	CONSTRAINT "doctor_listing_check" CHECK ("number" >= 1 and (not "agreed" or "agreed_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "online_rule" (
	"tenant_id" uuid,
	"schedule_id" uuid,
	"enabled" boolean NOT NULL,
	"type_ids" uuid[] NOT NULL,
	"days_ahead" integer NOT NULL,
	"notice_hours" integer NOT NULL,
	"max_per_shift" integer,
	"deadline_hours" integer NOT NULL,
	"approval" boolean NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"last_command_id" uuid,
	"updated_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "online_rule_pkey" PRIMARY KEY("tenant_id","schedule_id"),
	CONSTRAINT "online_rule_check" CHECK ("days_ahead" between 1 and 60 and "notice_hours" between 0 and 48 and ("max_per_shift" is null or "max_per_shift" between 1 and 200) and "deadline_hours" between 0 and 72 and cardinality("type_ids") <= 50 and (not "enabled" or cardinality("type_ids") >= 1) and "version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "public_page" (
	"tenant_id" uuid PRIMARY KEY,
	"state" text DEFAULT 'never' NOT NULL,
	"first_published_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"last_command_id" uuid,
	"updated_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "public_page_check" CHECK ("state" in ('never', 'published', 'stopped') and ("state" = 'never') = ("first_published_at" is null) and ("first_published_at" is null) = ("published_at" is null) and "version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "public_visit_daily" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tenant_id" uuid NOT NULL,
	"day" date NOT NULL,
	"visits" integer NOT NULL,
	CONSTRAINT "public_visit_daily_tenant_id_day_key" UNIQUE("tenant_id","day"),
	CONSTRAINT "public_visit_daily_check" CHECK ("visits" >= 1)
);
--> statement-breakpoint
ALTER TABLE "appointment_type" ADD COLUMN "bring" text;--> statement-breakpoint
ALTER TABLE "appointment_type" ADD COLUMN "bring_version" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "appointment_type" ADD COLUMN "bring_command_id" uuid;--> statement-breakpoint
ALTER TABLE "branch" ADD COLUMN "pin_lat" double precision;--> statement-breakpoint
ALTER TABLE "branch" ADD COLUMN "pin_lng" double precision;--> statement-breakpoint
ALTER TABLE "branch" ADD COLUMN "landmark" text;--> statement-breakpoint
ALTER TABLE "branch" ADD COLUMN "public_phone" text;--> statement-breakpoint
CREATE INDEX "doctor_photo_user_id_idx" ON "doctor_photo" ("user_id");--> statement-breakpoint
CREATE INDEX "doctor_verification_sent_at_idx" ON "doctor_verification" ("sent_at");--> statement-breakpoint
CREATE INDEX "doctor_verification_licence_key_idx" ON "doctor_verification" ("licence_key");--> statement-breakpoint
CREATE UNIQUE INDEX "public_address_clinic_id_current_key" ON "public_address" ("clinic_id") WHERE "redirects_until" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "verification_paper_user_id_kind_state_key" ON "verification_paper" ("user_id","kind","state") WHERE "state" <> 'replaced';--> statement-breakpoint
CREATE INDEX "verification_paper_delete_after_idx" ON "verification_paper" ("delete_after") WHERE "deleted_at" is null;--> statement-breakpoint
CREATE INDEX "branch_place_check_tenant_id_changed_at_idx" ON "branch_place_check" ("tenant_id","changed_at");--> statement-breakpoint
ALTER TABLE "doctor_photo" ADD CONSTRAINT "doctor_photo_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "doctor_profile" ADD CONSTRAINT "doctor_profile_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "doctor_verification" ADD CONSTRAINT "doctor_verification_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "doctor_verification" ADD CONSTRAINT "doctor_verification_sent_clinic_id_tenant_id_fkey" FOREIGN KEY ("sent_clinic_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "doctor_verification" ADD CONSTRAINT "doctor_verification_sent_city_id_city_id_fkey" FOREIGN KEY ("sent_city_id") REFERENCES "city"("id");--> statement-breakpoint
ALTER TABLE "public_address" ADD CONSTRAINT "public_address_clinic_id_tenant_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "published_clinic" ADD CONSTRAINT "published_clinic_clinic_id_tenant_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "verification_paper" ADD CONSTRAINT "verification_paper_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "branch_place_check" ADD CONSTRAINT "branch_place_check_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "branch_place_check" ADD CONSTRAINT "branch_place_check_city_id_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "city"("id");--> statement-breakpoint
ALTER TABLE "branch_place_check" ADD CONSTRAINT "branch_place_check_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_listing" ADD CONSTRAINT "doctor_listing_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "doctor_listing" ADD CONSTRAINT "doctor_listing_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_listing" ADD CONSTRAINT "doctor_listing_fee_service_fk" FOREIGN KEY ("tenant_id","fee_service_id") REFERENCES "service"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "online_rule" ADD CONSTRAINT "online_rule_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "online_rule" ADD CONSTRAINT "online_rule_schedule_fk" FOREIGN KEY ("tenant_id","schedule_id") REFERENCES "schedule"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "public_page" ADD CONSTRAINT "public_page_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "public_visit_daily" ADD CONSTRAINT "public_visit_daily_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "appointment_type" ADD CONSTRAINT "appointment_type_bring_check" CHECK (("bring" is null or char_length("bring") between 1 and 200) and "bring_version" >= 0);--> statement-breakpoint
ALTER TABLE "branch" ADD CONSTRAINT "branch_public_check" CHECK (("pin_lat" is null) = ("pin_lng" is null) and ("pin_lat" is null or ("pin_lat" between -90 and 90 and "pin_lng" between -180 and 180)) and ("landmark" is null or char_length(btrim("landmark")) between 1 and 120) and ("public_phone" is null or "public_phone" ~ '^\+[1-9][0-9]{7,14}$'));
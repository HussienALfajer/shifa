CREATE TABLE "patient_account_proof" (
	"proof_id" uuid PRIMARY KEY,
	"account_id" uuid,
	"phone_e164" text NOT NULL,
	"claim_id" uuid,
	"identified_at" timestamp with time zone,
	"done_at" timestamp with time zone,
	"command_id" uuid,
	CONSTRAINT "patient_account_proof_check" CHECK ("phone_e164" ~ '^\+[1-9][0-9]{7,14}$' and ("done_at" is null) = ("command_id" is null))
);
--> statement-breakpoint
CREATE TABLE "patient_consent_code" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"account_id" uuid NOT NULL,
	"code_hmac" text NOT NULL,
	"command_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"used_at" timestamp with time zone,
	"used_by" uuid,
	"used_for" uuid,
	"used_command_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_consent_code_check" CHECK ("code_hmac" ~ '^[0-9a-f]{64}$'
        and num_nulls("used_at", "used_by", "used_for", "used_command_id") in (0, 4)
        and "expires_at" > "created_at")
);
--> statement-breakpoint
CREATE TABLE "patient_device" (
	"id" uuid PRIMARY KEY,
	"account_id" uuid NOT NULL,
	"model" text,
	"brand" text,
	"sdk" smallint,
	"app_version" text,
	"push_token" text,
	"permission" text DEFAULT 'not_asked' NOT NULL,
	"channel" text DEFAULT 'high' NOT NULL,
	"battery" text DEFAULT 'unknown' NOT NULL,
	"live_turn" boolean DEFAULT true NOT NULL,
	"leave_now" boolean DEFAULT true NOT NULL,
	"last_receipt_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_device_check" CHECK (("model" is null or char_length("model") between 1 and 80) and ("brand" is null or char_length("brand") between 1 and 40) and ("app_version" is null or char_length("app_version") between 1 and 20)
        and ("push_token" is null or char_length("push_token") between 1 and 4096) and ("sdk" is null or "sdk" between 1 and 1000)
        and "permission" in ('granted', 'denied', 'not_asked')
        and "channel" in ('high', 'default', 'low', 'none')
        and "battery" in ('free', 'restricted', 'unknown'))
);
--> statement-breakpoint
CREATE TABLE "patient_favourite" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"account_id" uuid NOT NULL,
	"clinic_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"doctor_name" text NOT NULL,
	"clinic_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_favourite_account_id_clinic_id_member_id_key" UNIQUE("account_id","clinic_id","member_id"),
	CONSTRAINT "patient_favourite_check" CHECK (char_length("doctor_name") between 1 and 200 and char_length("clinic_name") between 1 and 200)
);
--> statement-breakpoint
CREATE TABLE "patient_health" (
	"person_id" uuid PRIMARY KEY,
	"account_id" uuid NOT NULL,
	"allergies" jsonb,
	"chronic" jsonb,
	"medicines" jsonb,
	"blood" text,
	"version" integer DEFAULT 1 NOT NULL,
	"command_id" uuid NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_health_check" CHECK (("allergies" is null or (jsonb_typeof("allergies") = 'object' and octet_length("allergies"::text) <= 8000)) and ("chronic" is null or (jsonb_typeof("chronic") = 'object' and octet_length("chronic"::text) <= 8000)) and ("medicines" is null or (jsonb_typeof("medicines") = 'object' and octet_length("medicines"::text) <= 8000))
        and ("blood" is null or "blood" in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown')) and "version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "patient_identity_claim" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"purpose" text NOT NULL,
	"code_hmac" text NOT NULL,
	"proof_id" uuid,
	"requester_id" uuid,
	"subject_key" text NOT NULL,
	"candidates" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"subject_id" uuid,
	"state" text DEFAULT 'waiting' NOT NULL,
	"misses" integer DEFAULT 0 NOT NULL,
	"command_id" uuid,
	"decided_in" uuid,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_identity_claim_check" CHECK ("purpose" in ('sign_in', 'recovery', 'web_deletion') and "state" in ('waiting', 'agreed', 'stopped', 'used')
        and "code_hmac" ~ '^[0-9a-f]{64}$' and "subject_key" ~ '^[0-9a-f]{64}$'
        and "misses" between 0 and 3
        and ("purpose" = 'recovery') = ("requester_id" is not null)
        and ("purpose" = 'recovery') = ("proof_id" is null)
        and ("state" in ('agreed', 'used')) = ("subject_id" is not null))
);
--> statement-breakpoint
CREATE TABLE "patient_inbox" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"account_id" uuid NOT NULL,
	"source_id" uuid NOT NULL,
	"event" text NOT NULL,
	"person_id" uuid,
	"clinic_id" uuid,
	"clinic_name" text,
	"subject" jsonb,
	"target" jsonb,
	"whatsapp" boolean DEFAULT false NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"read_at" timestamp with time zone,
	CONSTRAINT "patient_inbox_account_id_source_id_key" UNIQUE("account_id","source_id"),
	CONSTRAINT "patient_inbox_check" CHECK ("event" ~ '^[a-z_]{1,40}$' and ("clinic_name" is null or char_length("clinic_name") between 1 and 200)
        and ("subject" is null or octet_length("subject"::text) <= 1024)
        and ("target" is null or octet_length("target"::text) <= 256))
);
--> statement-breakpoint
CREATE TABLE "patient_try" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"account_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "patient_try_check" CHECK ("kind" in ('consent_code', 'check_in'))
);
--> statement-breakpoint
CREATE TABLE "app_news" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"kind" text NOT NULL,
	"account_id" uuid,
	"appointment_id" uuid,
	"release_id" uuid,
	"link_id" uuid,
	"queue_id" uuid,
	"ahead" smallint,
	"due_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "app_news_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "app_news_check" CHECK ("kind" in ('turn', 'turn_near', 'turn_called', 'turn_over', 'leave_now', 'paper_ready', 'access_changed', 'chart_phone_changed')
        and num_nonnulls("appointment_id", "release_id", "link_id", "queue_id") = 1
        and ("queue_id" is not null) = ("kind" = 'turn')
        and ("appointment_id" is not null) = ("kind" in ('turn_near', 'turn_called', 'turn_over', 'leave_now'))
        and ("release_id" is not null) = ("kind" = 'paper_ready')
        and ("ahead" is not null) <= ("kind" = 'turn_near')
        and "expires_at" > "created_at")
);
--> statement-breakpoint
CREATE TABLE "chart_link_attempt" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"patient_id" uuid NOT NULL,
	"phone_hmac" text NOT NULL,
	"phone_tail" text NOT NULL,
	"account_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"misses" integer NOT NULL,
	"mismatch" text NOT NULL,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "chart_link_attempt_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "chart_link_attempt_tenant_id_patient_id_phone_hmac_key" UNIQUE("tenant_id","patient_id","phone_hmac"),
	CONSTRAINT "chart_link_attempt_check" CHECK ("phone_hmac" ~ '^[0-9a-f]{64}$' and "phone_tail" ~ '^[0-9]{3}$'
        and "misses" between 1 and 3
        and "mismatch" in ('birth_year', 'sex', 'name'))
);
--> statement-breakpoint
CREATE TABLE "health_sharing" (
	"tenant_id" uuid,
	"person_id" uuid,
	"account_id" uuid NOT NULL,
	"patient_id" uuid NOT NULL,
	"shared" boolean NOT NULL,
	"said" jsonb DEFAULT '{}' NOT NULL,
	"sent_version" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "health_sharing_pkey" PRIMARY KEY("tenant_id","person_id"),
	CONSTRAINT "health_sharing_check" CHECK (jsonb_typeof("said") = 'object' and octet_length("said"::text) <= 200)
);
--> statement-breakpoint
CREATE TABLE "release_opening" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"release_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"account_id" uuid NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	CONSTRAINT "release_opening_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "release_opening_tenant_id_release_id_version_account_id_key" UNIQUE("tenant_id","release_id","version","account_id"),
	CONSTRAINT "release_opening_check" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "turn_alert" (
	"tenant_id" uuid,
	"appointment_id" uuid,
	"account_id" uuid,
	"near" smallint,
	"travel_minutes" smallint,
	"near_told" smallint,
	"leave_told_at" timestamp with time zone,
	"until" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "turn_alert_pkey" PRIMARY KEY("tenant_id","appointment_id","account_id"),
	CONSTRAINT "turn_alert_check" CHECK (("near" is null or "near" in (2, 3, 5, 10))
        and ("near_told" is null or "near_told" in (2, 3, 5, 10))
        and ("travel_minutes" is null or "travel_minutes" between 1 and 240))
);
--> statement-breakpoint
CREATE TABLE "published_doctor" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"clinic_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"name_key" text NOT NULL,
	"clinic_key" text NOT NULL,
	"specialty" text NOT NULL,
	"city_ids" uuid[] NOT NULL,
	"area_ids" uuid[] NOT NULL,
	"nearest_at" timestamp with time zone,
	"content" jsonb NOT NULL,
	"refreshed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "published_doctor_clinic_id_member_id_key" UNIQUE("clinic_id","member_id"),
	CONSTRAINT "published_doctor_check" CHECK ("specialty" in ('general', 'dental', 'orthopedics')
        and char_length("name_key") <= 400 and char_length("clinic_key") <= 400
        and jsonb_typeof("content") = 'object' and octet_length("content"::text) <= 20000)
);
--> statement-breakpoint
ALTER TABLE "queue_entry" ADD COLUMN "arrived_by" text;--> statement-breakpoint
ALTER TABLE "queue_entry" ADD COLUMN "arrival_undone_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "chart_link" ADD COLUMN "why" text;--> statement-breakpoint
ALTER TABLE "chart_link" ADD COLUMN "relation" text DEFAULT 'other' NOT NULL;--> statement-breakpoint
ALTER TABLE "chart_link" ADD COLUMN "linked_by" text DEFAULT 'self' NOT NULL;--> statement-breakpoint
ALTER TABLE "chart_link" ADD COLUMN "linked_by_user" uuid;--> statement-breakpoint
ALTER TABLE "chart_link" ADD COLUMN "consent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "chart_link" ADD COLUMN "consent_way" text;--> statement-breakpoint
ALTER TABLE "chart_link" ADD COLUMN "consent_by" uuid;--> statement-breakpoint
ALTER TABLE "chart_link" ADD COLUMN "consent_from" uuid;--> statement-breakpoint
ALTER TABLE "chart_link" ADD COLUMN "file_closed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "chart_link" ADD COLUMN "phone_changed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "chart_link" ADD COLUMN "merged_from" uuid;--> statement-breakpoint
ALTER TABLE "chart_link" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "chart_link" ADD COLUMN "command_id" uuid;--> statement-breakpoint
ALTER TABLE "chart_link" ADD COLUMN "end_reason" text;--> statement-breakpoint
ALTER TABLE "chart_link" ADD COLUMN "ended_by" uuid;--> statement-breakpoint
ALTER TABLE "patient_account" ADD COLUMN "deletion_asked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "patient_account" ADD COLUMN "deletes_on" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "patient_account" ADD COLUMN "deletion_command_id" uuid;--> statement-breakpoint
ALTER TABLE "patient_account" ADD COLUMN "last_near" smallint;--> statement-breakpoint
ALTER TABLE "patient_account" ADD COLUMN "last_travel" smallint;--> statement-breakpoint
ALTER TABLE "patient_person" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "patient_person" ADD COLUMN "saved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "patient_person" ADD COLUMN "renamed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "patient_session" ADD COLUMN "client" text DEFAULT 'web' NOT NULL;--> statement-breakpoint
ALTER TABLE "patient_session" ADD COLUMN "last_used_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "patient_session" ADD COLUMN "ended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "patient_sign_in" ADD COLUMN "client" text DEFAULT 'web' NOT NULL;--> statement-breakpoint
ALTER TABLE "patient_sign_in" ADD COLUMN "device_model" text;--> statement-breakpoint
ALTER TABLE "patient_sign_in" ADD COLUMN "app_version" text;--> statement-breakpoint
ALTER TABLE "patient_sign_in" ADD COLUMN "claim_id" uuid;--> statement-breakpoint
CREATE INDEX "chart_link_tenant_id_account_id_idx" ON "chart_link" ("tenant_id","account_id");--> statement-breakpoint
CREATE INDEX "patient_account_deletes_on_idx" ON "patient_account" ("deletes_on");--> statement-breakpoint
CREATE INDEX "patient_account_proof_account_id_idx" ON "patient_account_proof" ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "patient_consent_code_account_id_open_key" ON "patient_consent_code" ("account_id") WHERE "ended_at" is null and "used_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "patient_consent_code_code_hmac_open_key" ON "patient_consent_code" ("code_hmac") WHERE "ended_at" is null and "used_at" is null;--> statement-breakpoint
CREATE INDEX "patient_consent_code_used_by_idx" ON "patient_consent_code" ("used_by");--> statement-breakpoint
CREATE INDEX "patient_consent_code_expires_at_idx" ON "patient_consent_code" ("expires_at");--> statement-breakpoint
CREATE INDEX "patient_device_account_id_idx" ON "patient_device" ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "patient_device_push_token_key" ON "patient_device" ("push_token");--> statement-breakpoint
CREATE INDEX "patient_health_account_id_idx" ON "patient_health" ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "patient_identity_claim_code_hmac_key" ON "patient_identity_claim" ("code_hmac");--> statement-breakpoint
CREATE INDEX "patient_identity_claim_subject_key_created_at_idx" ON "patient_identity_claim" ("subject_key","created_at");--> statement-breakpoint
CREATE INDEX "patient_identity_claim_proof_id_idx" ON "patient_identity_claim" ("proof_id");--> statement-breakpoint
CREATE INDEX "patient_identity_claim_requester_id_idx" ON "patient_identity_claim" ("requester_id");--> statement-breakpoint
CREATE INDEX "patient_identity_claim_subject_id_idx" ON "patient_identity_claim" ("subject_id");--> statement-breakpoint
CREATE INDEX "patient_inbox_account_id_at_idx" ON "patient_inbox" ("account_id","at");--> statement-breakpoint
CREATE INDEX "patient_try_account_id_kind_at_idx" ON "patient_try" ("account_id","kind","at");--> statement-breakpoint
CREATE INDEX "app_news_tenant_id_due_at_idx" ON "app_news" ("tenant_id","due_at");--> statement-breakpoint
CREATE INDEX "app_news_tenant_id_appointment_id_idx" ON "app_news" ("tenant_id","appointment_id");--> statement-breakpoint
CREATE INDEX "health_sharing_tenant_id_account_id_idx" ON "health_sharing" ("tenant_id","account_id");--> statement-breakpoint
CREATE INDEX "health_sharing_tenant_id_patient_id_idx" ON "health_sharing" ("tenant_id","patient_id");--> statement-breakpoint
CREATE INDEX "turn_alert_tenant_id_until_idx" ON "turn_alert" ("tenant_id","until");--> statement-breakpoint
CREATE INDEX "published_doctor_specialty_nearest_at_idx" ON "published_doctor" ("specialty","nearest_at");--> statement-breakpoint
ALTER TABLE "patient_account_proof" ADD CONSTRAINT "patient_account_proof_proof_id_phone_proof_id_fkey" FOREIGN KEY ("proof_id") REFERENCES "phone_proof"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "patient_account_proof" ADD CONSTRAINT "patient_account_proof_account_id_patient_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "patient_account"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "patient_consent_code" ADD CONSTRAINT "patient_consent_code_account_id_patient_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "patient_account"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "patient_consent_code" ADD CONSTRAINT "patient_consent_code_used_by_patient_account_id_fkey" FOREIGN KEY ("used_by") REFERENCES "patient_account"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "patient_device" ADD CONSTRAINT "patient_device_id_patient_session_id_fkey" FOREIGN KEY ("id") REFERENCES "patient_session"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "patient_device" ADD CONSTRAINT "patient_device_account_id_patient_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "patient_account"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "patient_favourite" ADD CONSTRAINT "patient_favourite_account_id_patient_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "patient_account"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "patient_favourite" ADD CONSTRAINT "patient_favourite_clinic_id_tenant_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "patient_health" ADD CONSTRAINT "patient_health_person_id_patient_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "patient_person"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "patient_health" ADD CONSTRAINT "patient_health_account_id_patient_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "patient_account"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "patient_identity_claim" ADD CONSTRAINT "patient_identity_claim_proof_id_phone_proof_id_fkey" FOREIGN KEY ("proof_id") REFERENCES "phone_proof"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "patient_identity_claim" ADD CONSTRAINT "patient_identity_claim_requester_id_patient_account_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "patient_account"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "patient_identity_claim" ADD CONSTRAINT "patient_identity_claim_subject_id_patient_account_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "patient_account"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "patient_inbox" ADD CONSTRAINT "patient_inbox_account_id_patient_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "patient_account"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "patient_inbox" ADD CONSTRAINT "patient_inbox_clinic_id_tenant_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "patient_try" ADD CONSTRAINT "patient_try_account_id_patient_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "patient_account"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "app_news" ADD CONSTRAINT "app_news_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "app_news" ADD CONSTRAINT "app_news_appointment_fk" FOREIGN KEY ("tenant_id","appointment_id") REFERENCES "appointment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "app_news" ADD CONSTRAINT "app_news_release_fk" FOREIGN KEY ("tenant_id","release_id") REFERENCES "patient_release"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "app_news" ADD CONSTRAINT "app_news_link_fk" FOREIGN KEY ("tenant_id","link_id") REFERENCES "chart_link"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "chart_link_attempt" ADD CONSTRAINT "chart_link_attempt_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "chart_link_attempt" ADD CONSTRAINT "chart_link_attempt_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "health_sharing" ADD CONSTRAINT "health_sharing_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "health_sharing" ADD CONSTRAINT "health_sharing_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "release_opening" ADD CONSTRAINT "release_opening_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "release_opening" ADD CONSTRAINT "release_opening_release_fk" FOREIGN KEY ("tenant_id","release_id") REFERENCES "patient_release"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "turn_alert" ADD CONSTRAINT "turn_alert_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "turn_alert" ADD CONSTRAINT "turn_alert_appointment_fk" FOREIGN KEY ("tenant_id","appointment_id") REFERENCES "appointment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "published_doctor" ADD CONSTRAINT "published_doctor_clinic_id_tenant_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "queue_entry" ADD CONSTRAINT "queue_entry_arrived_by_check" CHECK ("arrived_by" is null or "arrived_by" in ('staff', 'patient'));--> statement-breakpoint
ALTER TABLE "chart_link" ADD CONSTRAINT "chart_link_file_check" CHECK (("why" is null or "why" in ('holder', 'child', 'consent'))
        and ("access" <> 'file' or ("why" is not null and "file_closed_at" is null))
        and ("why" is distinct from 'consent' or "consent_at" is not null));--> statement-breakpoint
ALTER TABLE "chart_link" ADD CONSTRAINT "chart_link_consent_check" CHECK (("consent_at" is null) = ("consent_way" is null)
        and ("consent_way" is null or "consent_way" in ('in_person', 'own_phone'))
        and ("consent_way" is not distinct from 'in_person') = ("consent_by" is not null)
        and ("consent_way" is not distinct from 'own_phone') = ("consent_from" is not null));--> statement-breakpoint
ALTER TABLE "chart_link" ADD CONSTRAINT "chart_link_origin_check" CHECK ("relation" in ('self', 'child', 'parent', 'spouse', 'sibling', 'other') and "linked_by" in ('self', 'staff')
        and ("linked_by" = 'staff') = ("linked_by_user" is not null) and "version" >= 1);--> statement-breakpoint
ALTER TABLE "chart_link" ADD CONSTRAINT "chart_link_end_check" CHECK (("end_reason" is null or "end_reason" in ('patient_asked', 'phone_not_theirs', 'by_mistake'))
        and ("ended_at" is not null or num_nonnulls("end_reason", "ended_by") = 0));--> statement-breakpoint
ALTER TABLE "patient_account" ADD CONSTRAINT "patient_account_deletion_check" CHECK (num_nulls("deletion_asked_at", "deletes_on", "deletion_command_id") in (0, 3));--> statement-breakpoint
ALTER TABLE "patient_account" ADD CONSTRAINT "patient_account_alerts_check" CHECK (("last_near" is null or "last_near" between 0 and 10)
        and ("last_travel" is null or "last_travel" between 0 and 240));--> statement-breakpoint
ALTER TABLE "patient_session" ADD CONSTRAINT "patient_session_client_check" CHECK ("client" in ('web', 'app'));--> statement-breakpoint
ALTER TABLE "patient_sign_in" ADD CONSTRAINT "patient_sign_in_client_check" CHECK ("client" in ('web', 'app')
        and ("device_model" is null or char_length("device_model") between 1 and 80)
        and ("app_version" is null or char_length("app_version") between 1 and 20));--> statement-breakpoint
ALTER TABLE "appointment_event" DROP CONSTRAINT "appointment_event_kind_check", ADD CONSTRAINT "appointment_event_kind_check" CHECK ("kind" in ('created', 'rescheduled', 'confirmed', 'cancelled', 'moved_chart', 'arrived', 'called', 'recalled', 'done', 'done_undone', 'back_to_waiting', 'no_show', 'no_show_undone', 'emergency', 'moved_in_queue', 'request_accepted', 'move_requested', 'arrival_undone'));--> statement-breakpoint
ALTER TABLE "appointment" DROP CONSTRAINT "appointment_confirmed_channel_check", ADD CONSTRAINT "appointment_confirmed_channel_check" CHECK (("status" <> 'confirmed' or "confirmed_channel" is not null)
        and ("confirmed_channel" is null
          or "confirmed_channel" in ('phone', 'whatsapp', 'in_person', 'app')));--> statement-breakpoint
ALTER TABLE "appointment_event" DROP CONSTRAINT "appointment_event_by_check", ADD CONSTRAINT "appointment_event_by_check" CHECK ("by" is not null or "kind" = 'no_show'
        or ("kind" in ('created', 'confirmed', 'rescheduled', 'cancelled', 'move_requested',
            'arrived')
          and coalesce("data" ->> 'actor', '') in ('patient', 'system')));--> statement-breakpoint
ALTER TABLE "queue_command" DROP CONSTRAINT "queue_command_kind_check", ADD CONSTRAINT "queue_command_kind_check" CHECK ("kind" in ('arrive', 'no_show', 'emergency', 'move', 'walk_in', 'next', 'recall', 'call', 'undo', 'back_to_waiting', 'reopen', 'delay', 'room', 'undo_arrival'));--> statement-breakpoint
ALTER TABLE "realtime_outbox" DROP CONSTRAINT "realtime_outbox_channel_check", ADD CONSTRAINT "realtime_outbox_channel_check" CHECK ("channel" ~ '^(queue|clinical|screen|member|turn):[0-9a-f-]{36}:[0-9a-f-]{36}$' and split_part("channel", ':', 2) = "tenant_id"::text);--> statement-breakpoint
ALTER TABLE "history_item" DROP CONSTRAINT "history_item_check", ADD CONSTRAINT "history_item_check" CHECK ("type" in ('allergy', 'chronic', 'medication', 'surgery', 'family', 'social', 'pregnancy', 'no_known_allergy', 'blood_group') and "source" in ('clinic', 'self_reported') and "version" >= 1 and "revisions" >= 0 and "combined_into_id" is distinct from "id");--> statement-breakpoint
ALTER TABLE "phone_proof" DROP CONSTRAINT "phone_proof_purpose_check", ADD CONSTRAINT "phone_proof_purpose_check" CHECK ("purpose" in ('patient_sign_in', 'staff_phone', 'staff_password', 'patient_phone', 'patient_deletion', 'web_deletion'));
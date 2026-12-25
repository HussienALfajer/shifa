CREATE TABLE "chart_link" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"account_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"patient_id" uuid NOT NULL,
	"access" text DEFAULT 'appointments' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	CONSTRAINT "chart_link_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "chart_link_access_check" CHECK ("access" in ('appointments', 'file'))
);
--> statement-breakpoint
CREATE TABLE "online_booking" (
	"tenant_id" uuid,
	"appointment_id" uuid,
	"account_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"for_self" boolean NOT NULL,
	"booker_name" text,
	"shown_fee" jsonb NOT NULL,
	"privacy_version" integer NOT NULL,
	"moves" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "online_booking_pkey" PRIMARY KEY("tenant_id","appointment_id"),
	CONSTRAINT "online_booking_check" CHECK ("moves" between 0 and 3 and "privacy_version" >= 1
        and ("booker_name" is null or char_length("booker_name") between 1 and 120)
        and (not "for_self" or "booker_name" is null)
        and octet_length("shown_fee"::text) <= 1024)
);
--> statement-breakpoint
CREATE TABLE "online_chart" (
	"tenant_id" uuid,
	"patient_id" uuid,
	"similar_id" uuid,
	"answer" text,
	"answered_at" timestamp with time zone,
	"answered_by" uuid,
	"command_id" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "online_chart_pkey" PRIMARY KEY("tenant_id","patient_id"),
	CONSTRAINT "online_chart_check" CHECK (("answer" is null or "answer" in ('joined', 'kept'))
        and num_nulls("answer", "answered_at", "answered_by", "command_id") in (0, 4)
        and ("similar_id" is null or "similar_id" <> "patient_id") and "version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "booking_hold" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"device_hmac" text NOT NULL,
	"clinic_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"type_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"busy_until" timestamp with time zone NOT NULL,
	"queue_date" date,
	"queue_shift_start" integer,
	"queue_number" integer,
	"day" date NOT NULL,
	"held_at" timestamp with time zone NOT NULL,
	"until" timestamp with time zone NOT NULL,
	"proven" boolean DEFAULT false NOT NULL,
	"released_at" timestamp with time zone,
	"used_by" uuid,
	CONSTRAINT "booking_hold_device_check" CHECK ("device_hmac" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "booking_hold_times_check" CHECK ("busy_until" > "starts_at" and "until" > "held_at"
        and "until" <= "held_at" + interval '15 minutes'
        and ("used_by" is null or "released_at" is not null)),
	CONSTRAINT "booking_hold_queue_check" CHECK (num_nulls("queue_date", "queue_shift_start", "queue_number") in (0, 3)
        and ("queue_shift_start" is null or "queue_shift_start" between 0 and 1439)
        and ("queue_number" is null or "queue_number" >= 1))
);
--> statement-breakpoint
CREATE TABLE "patient_account" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"phone_e164" text,
	"retired_at" timestamp with time zone,
	"year_misses" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_account_phone_check" CHECK ("phone_e164" ~ '^\+[1-9][0-9]{7,14}$'),
	CONSTRAINT "patient_account_retired_check" CHECK (("phone_e164" is null) = ("retired_at" is not null)),
	CONSTRAINT "patient_account_year_misses_check" CHECK ("year_misses" between 0 and 3)
);
--> statement-breakpoint
CREATE TABLE "patient_consent" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"account_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "patient_consent_version_check" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "patient_person" (
	"id" uuid PRIMARY KEY,
	"account_id" uuid NOT NULL,
	"relation" text NOT NULL,
	"given_name" text NOT NULL,
	"father_name" text,
	"family_name" text NOT NULL,
	"sex" text NOT NULL,
	"birth_date" date NOT NULL,
	"birth_date_estimated" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_person_check" CHECK ("relation" in ('self', 'child', 'parent', 'spouse', 'sibling', 'other') and "sex" in ('male', 'female')
        and ("given_name" is null or (char_length("given_name") between 1 and 40 and "given_name" = btrim("given_name"))) and ("father_name" is null or (char_length("father_name") between 1 and 40 and "father_name" = btrim("father_name"))) and ("family_name" is null or (char_length("family_name") between 1 and 40 and "family_name" = btrim("family_name"))))
);
--> statement-breakpoint
CREATE TABLE "patient_session" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"account_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "patient_session_token_check" CHECK ("token_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "patient_session_expires_check" CHECK ("expires_at" > "created_at")
);
--> statement-breakpoint
CREATE TABLE "patient_sign_in" (
	"proof_id" uuid PRIMARY KEY,
	"phone_e164" text NOT NULL,
	"hold_id" uuid,
	"privacy_version" integer NOT NULL,
	CONSTRAINT "patient_sign_in_check" CHECK ("phone_e164" ~ '^\+[1-9][0-9]{7,14}$' and "privacy_version" >= 1)
);
--> statement-breakpoint
ALTER TABLE "appointment" ADD COLUMN "cancelled_by_kind" text;--> statement-breakpoint
ALTER TABLE "appointment" ADD COLUMN "approval" text;--> statement-breakpoint
ALTER TABLE "appointment" ADD COLUMN "decide_by" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "appointment" ADD COLUMN "move_of_id" uuid;--> statement-breakpoint
ALTER TABLE "appointment" ADD COLUMN "decline_reason" text;--> statement-breakpoint
ALTER TABLE "patient" ADD COLUMN "online_blocked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "patient" ADD COLUMN "online_blocked_by" uuid;--> statement-breakpoint
ALTER TABLE "notice" ADD COLUMN "appointment_id" uuid;--> statement-breakpoint
ALTER TABLE "notice" ADD COLUMN "member_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "appointment_move_waiting_key" ON "appointment" ("tenant_id","move_of_id") WHERE "status" = 'booked';--> statement-breakpoint
CREATE INDEX "appointment_tenant_id_decide_by_waiting_idx" ON "appointment" ("tenant_id","decide_by") WHERE "approval" = 'waiting' and "status" = 'booked';--> statement-breakpoint
CREATE UNIQUE INDEX "chart_link_person_key" ON "chart_link" ("tenant_id","account_id","person_id") WHERE "ended_at" is null;--> statement-breakpoint
CREATE INDEX "chart_link_tenant_id_patient_id_idx" ON "chart_link" ("tenant_id","patient_id");--> statement-breakpoint
CREATE INDEX "online_booking_tenant_id_account_id_idx" ON "online_booking" ("tenant_id","account_id");--> statement-breakpoint
CREATE INDEX "online_chart_tenant_id_similar_id_idx" ON "online_chart" ("tenant_id","similar_id");--> statement-breakpoint
CREATE INDEX "booking_hold_device_hmac_idx" ON "booking_hold" ("device_hmac");--> statement-breakpoint
CREATE INDEX "booking_hold_clinic_id_member_id_until_idx" ON "booking_hold" ("clinic_id","member_id","until");--> statement-breakpoint
CREATE INDEX "booking_hold_until_idx" ON "booking_hold" ("until");--> statement-breakpoint
CREATE UNIQUE INDEX "patient_account_phone_e164_key" ON "patient_account" ("phone_e164");--> statement-breakpoint
CREATE UNIQUE INDEX "patient_consent_account_id_version_key" ON "patient_consent" ("account_id","version");--> statement-breakpoint
CREATE INDEX "patient_person_account_id_idx" ON "patient_person" ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "patient_person_self_key" ON "patient_person" ("account_id") WHERE "relation" = 'self';--> statement-breakpoint
CREATE UNIQUE INDEX "patient_session_token_hash_key" ON "patient_session" ("token_hash");--> statement-breakpoint
CREATE INDEX "patient_session_account_id_idx" ON "patient_session" ("account_id");--> statement-breakpoint
CREATE INDEX "patient_session_expires_at_idx" ON "patient_session" ("expires_at");--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_move_of_fk" FOREIGN KEY ("tenant_id","move_of_id") REFERENCES "appointment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "notice" ADD CONSTRAINT "notice_appointment_fk" FOREIGN KEY ("tenant_id","appointment_id") REFERENCES "appointment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "notice" ADD CONSTRAINT "notice_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "chart_link" ADD CONSTRAINT "chart_link_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "chart_link" ADD CONSTRAINT "chart_link_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "online_booking" ADD CONSTRAINT "online_booking_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "online_booking" ADD CONSTRAINT "online_booking_appointment_fk" FOREIGN KEY ("tenant_id","appointment_id") REFERENCES "appointment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "online_chart" ADD CONSTRAINT "online_chart_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "online_chart" ADD CONSTRAINT "online_chart_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "online_chart" ADD CONSTRAINT "online_chart_similar_fk" FOREIGN KEY ("tenant_id","similar_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "booking_hold" ADD CONSTRAINT "booking_hold_clinic_id_tenant_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "patient_consent" ADD CONSTRAINT "patient_consent_account_id_patient_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "patient_account"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "patient_person" ADD CONSTRAINT "patient_person_account_id_patient_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "patient_account"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "patient_session" ADD CONSTRAINT "patient_session_account_id_patient_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "patient_account"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "patient_sign_in" ADD CONSTRAINT "patient_sign_in_proof_id_phone_proof_id_fkey" FOREIGN KEY ("proof_id") REFERENCES "phone_proof"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_approval_check" CHECK (("approval" is null or "approval" in ('waiting', 'accepted'))
        and ("approval" is not distinct from 'waiting') <= ("decide_by" is not null
          and "source" in ('web', 'app') and "status" in ('booked', 'cancelled'))
        and ("move_of_id" is null
          or ("approval" is not distinct from 'waiting' and "move_of_id" <> "id")));--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_decline_check" CHECK (("cancel_reason" is not distinct from 'declined') = ("decline_reason" is not null)
        and ("decline_reason" is null
          or "decline_reason" in ('doctor_unavailable', 'other_doctor', 'call_us', 'day_full')));--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_cancelled_by_kind_check" CHECK (("cancelled_by_kind" is null or ("status" = 'cancelled'
          and "cancelled_by_kind" in ('member', 'patient', 'system')))
        and ("cancelled_by_kind" is null or "cancelled_by_kind" = 'member'
          or "cancelled_by" = '00000000-0000-0000-0000-000000000000'));--> statement-breakpoint
ALTER TABLE "patient" ADD CONSTRAINT "patient_online_blocked_check" CHECK (("online_blocked_at" is null) = ("online_blocked_by" is null));--> statement-breakpoint
ALTER TABLE "notice" ADD CONSTRAINT "notice_online_check" CHECK (("appointment_id" is not null)
          = ("kind" in ('online_booking', 'booking_request', 'online_move', 'online_cancel'))
        and ("member_id" is not null) = ("kind" in ('verification_decided', 'licence_ending')));--> statement-breakpoint
ALTER TABLE "appointment" DROP CONSTRAINT "appointment_source_check", ADD CONSTRAINT "appointment_source_check" CHECK ("source" in ('phone', 'in_person', 'walk_in', 'web', 'app'));--> statement-breakpoint
ALTER TABLE "appointment" DROP CONSTRAINT "appointment_cancel_check", ADD CONSTRAINT "appointment_cancel_check" CHECK (("status" = 'cancelled') = ("cancel_reason" is not null
          and "cancelled_by" is not null and "cancelled_at" is not null)
        and ("cancel_reason" is null or "cancel_reason" in ('patient_request', 'clinic', 'doctor_leave', 'other', 'declined', 'unanswered', 'move_ended')));--> statement-breakpoint
ALTER TABLE "appointment_event" DROP CONSTRAINT "appointment_event_by_check", ADD CONSTRAINT "appointment_event_by_check" CHECK ("by" is not null or "kind" = 'no_show'
        or ("kind" in ('created', 'confirmed', 'rescheduled', 'cancelled')
          and coalesce("data" ->> 'actor', '') in ('patient', 'system')));--> statement-breakpoint
ALTER TABLE "message" DROP CONSTRAINT "message_event_check", ADD CONSTRAINT "message_event_check" CHECK ("event" in ('booked', 'moved', 'cancelled', 'reminder', 'reminder_soon', 'delay', 'delay_cleared', 'follow_up', 'installment', 'request_accepted', 'request_declined', 'request_unanswered'));--> statement-breakpoint
ALTER TABLE "message_event" DROP CONSTRAINT "message_event_event_check", ADD CONSTRAINT "message_event_event_check" CHECK ("event" in ('booked', 'moved', 'cancelled', 'reminder', 'reminder_soon', 'delay', 'delay_cleared', 'follow_up', 'installment', 'request_accepted', 'request_declined', 'request_unanswered'));--> statement-breakpoint
ALTER TABLE "message_wording_set" DROP CONSTRAINT "message_wording_set_event_check", ADD CONSTRAINT "message_wording_set_event_check" CHECK ("event" in ('booked', 'moved', 'cancelled', 'reminder', 'reminder_soon', 'delay', 'delay_cleared', 'follow_up', 'installment', 'request_accepted', 'request_declined', 'request_unanswered'));--> statement-breakpoint
ALTER TABLE "notice" DROP CONSTRAINT "notice_kind_check", ADD CONSTRAINT "notice_kind_check" CHECK ("kind" in ('cancel_request', 'unclear_reply', 'late_reply', 'tasks_due', 'whatsapp_paused', 'whatsapp_unlinked', 'whatsapp_unseen', 'online_booking', 'booking_request', 'online_move', 'online_cancel', 'verification_decided', 'licence_ending'));--> statement-breakpoint
ALTER TABLE "notice" DROP CONSTRAINT "notice_subject_check", ADD CONSTRAINT "notice_subject_check" CHECK (case when "kind" like 'whatsapp%' then "branch_id" is null and "reply_id" is null
        when "kind" in ('verification_decided', 'licence_ending')
          then "branch_id" is null and "reply_id" is null
        when "kind" in ('tasks_due', 'online_booking', 'booking_request', 'online_move',
          'online_cancel') then "branch_id" is not null and "reply_id" is null
        else "branch_id" is not null and "reply_id" is not null end);
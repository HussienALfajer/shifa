CREATE TABLE "messaging_daily" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"day" date NOT NULL,
	"sent" integer DEFAULT 0 NOT NULL,
	"failed" integer DEFAULT 0 NOT NULL,
	"warnings" integer DEFAULT 0 NOT NULL,
	"hidden" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "messaging_daily_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "messaging_daily_counts_check" CHECK ("sent" >= 0 and "failed" >= 0 and "warnings" >= 0 and "hidden" >= 0)
);
--> statement-breakpoint
CREATE TABLE "messaging_stop" (
	"tenant_id" uuid PRIMARY KEY,
	"stopped" boolean NOT NULL,
	"reason" text,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"command_id" uuid NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "messaging_stop_reason_check" CHECK ((not "stopped" or "reason" is not null) and char_length("reason") between 3 and 500),
	CONSTRAINT "messaging_stop_version_check" CHECK ("version" > 0)
);
--> statement-breakpoint
CREATE TABLE "phone_claim" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"code_hmac" text NOT NULL,
	"device_hmac" text NOT NULL,
	"phone_e164" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"verified_at" timestamp with time zone,
	"command_id" uuid,
	"verified_in" uuid,
	"verified_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "phone_claim_phone_check" CHECK ("phone_e164" ~ '^\+[1-9][0-9]{7,14}$'),
	CONSTRAINT "phone_claim_hashes_check" CHECK ("code_hmac" ~ '^[0-9a-f]{64}$' and "device_hmac" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "phone_claim_verified_check" CHECK (num_nulls("verified_at", "command_id", "verified_in", "verified_by") in (0, 4))
);
--> statement-breakpoint
CREATE TABLE "phone_proof" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"purpose" text NOT NULL,
	"state" text DEFAULT 'waiting' NOT NULL,
	"code_hmac" text NOT NULL,
	"device_hmac" text NOT NULL,
	"phone_hmac" text NOT NULL,
	"ip_hmac" text NOT NULL,
	"user_id" uuid,
	"expires_at" timestamp with time zone NOT NULL,
	"verified_at" timestamp with time zone,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "phone_proof_purpose_check" CHECK ("purpose" in ('patient_sign_in', 'staff_phone', 'staff_password')),
	CONSTRAINT "phone_proof_state_check" CHECK ("state" in ('waiting', 'hidden_number', 'wrong_sender', 'verified')),
	CONSTRAINT "phone_proof_hashes_check" CHECK ("code_hmac" ~ '^[0-9a-f]{64}$' and "device_hmac" ~ '^[0-9a-f]{64}$' and "phone_hmac" ~ '^[0-9a-f]{64}$' and "ip_hmac" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "phone_proof_verified_check" CHECK (("state" = 'verified') = ("verified_at" is not null) and ("used_at" is null or "verified_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "platform_inbound" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"event_hash" text NOT NULL,
	"sender_hmac" text,
	"hidden" boolean DEFAULT false NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"replied_at" timestamp with time zone,
	CONSTRAINT "platform_inbound_hashes_check" CHECK ("event_hash" ~ '^[0-9a-f]{64}$' and "sender_hmac" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE TABLE "platform_whatsapp" (
	"id" uuid PRIMARY KEY DEFAULT '00000000-0000-4000-8000-000000000001',
	"number_e164" text,
	"status" text DEFAULT 'not_linked' NOT NULL,
	"status_at" timestamp with time zone DEFAULT now() NOT NULL,
	"scan_started_at" timestamp with time zone,
	"linked_at" timestamp with time zone,
	"last_seen_at" timestamp with time zone,
	"gateway_down_at" timestamp with time zone,
	"checked_at" timestamp with time zone,
	"removal_owed" boolean DEFAULT false NOT NULL,
	"stopped_all" boolean DEFAULT false NOT NULL,
	"stop_reason" text,
	"stop_changed_at" timestamp with time zone,
	"stop_command_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_whatsapp_id_check" CHECK ("id" = '00000000-0000-4000-8000-000000000001'),
	CONSTRAINT "platform_whatsapp_number_check" CHECK ("number_e164" ~ '^\+[1-9][0-9]{7,14}$'),
	CONSTRAINT "platform_whatsapp_status_check" CHECK ("status" in ('not_linked', 'scanning', 'linking', 'linked', 'unlinked_by_phone')),
	CONSTRAINT "platform_whatsapp_reason_check" CHECK ((not "stopped_all" or "stop_reason" is not null) and char_length("stop_reason") between 3 and 500)
);
--> statement-breakpoint
CREATE TABLE "verified_phone" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"phone_e164" text NOT NULL,
	"verified_at" timestamp with time zone NOT NULL,
	"verified_by" uuid NOT NULL,
	"claim_id" uuid NOT NULL,
	CONSTRAINT "verified_phone_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "verified_phone_phone_check" CHECK ("phone_e164" ~ '^\+[1-9][0-9]{7,14}$')
);
--> statement-breakpoint
CREATE TABLE "whatsapp_opt_in" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"number_e164" text NOT NULL,
	"phone_e164" text NOT NULL,
	"state" text NOT NULL,
	"state_at" timestamp with time zone NOT NULL,
	"asked_on_at" timestamp with time zone,
	"asked_off_at" timestamp with time zone,
	"first_at" timestamp with time zone NOT NULL,
	"last_inbound_at" timestamp with time zone NOT NULL,
	CONSTRAINT "whatsapp_opt_in_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "whatsapp_opt_in_number_check" CHECK ("number_e164" ~ '^\+[1-9][0-9]{7,14}$'),
	CONSTRAINT "whatsapp_opt_in_phone_check" CHECK ("phone_e164" ~ '^\+[1-9][0-9]{7,14}$'),
	CONSTRAINT "whatsapp_opt_in_state_check" CHECK ("state" in ('on', 'stopped'))
);
--> statement-breakpoint
CREATE TABLE "whatsapp_risk_acceptance" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"risk_version" integer NOT NULL,
	"accepted_by" uuid NOT NULL,
	"command_id" uuid NOT NULL,
	"accepted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "whatsapp_risk_acceptance_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "whatsapp_risk_acceptance_version_check" CHECK ("risk_version" > 0)
);
--> statement-breakpoint
CREATE TABLE "whatsapp_seen" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"event_hash" text NOT NULL,
	"seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "whatsapp_seen_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "whatsapp_seen_event_hash_check" CHECK ("event_hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE TABLE "whatsapp_session" (
	"tenant_id" uuid PRIMARY KEY,
	"number_e164" text,
	"status" text DEFAULT 'not_linked' NOT NULL,
	"status_at" timestamp with time zone DEFAULT now() NOT NULL,
	"scan_started_at" timestamp with time zone,
	"linked_at" timestamp with time zone,
	"linked_by" uuid,
	"last_seen_at" timestamp with time zone,
	"gateway_down_at" timestamp with time zone,
	"paused_until" timestamp with time zone,
	"needs_resume" boolean DEFAULT false NOT NULL,
	"cause" text,
	"cause_at" timestamp with time zone,
	"warning" text,
	"checked_at" timestamp with time zone,
	"removal_owed" boolean DEFAULT false NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "whatsapp_session_number_check" CHECK ("number_e164" ~ '^\+[1-9][0-9]{7,14}$'),
	CONSTRAINT "whatsapp_session_status_check" CHECK ("status" in ('not_linked', 'scanning', 'linking', 'linked', 'unlinked_by_phone')),
	CONSTRAINT "whatsapp_session_cause_check" CHECK ("cause" in ('restricted', 'capped', 'warned')),
	CONSTRAINT "whatsapp_session_linked_check" CHECK ("status" <> 'linked' or ("number_e164" is not null and "linked_at" is not null)),
	CONSTRAINT "whatsapp_session_pause_check" CHECK ("needs_resume" = ("paused_until" is not null) and (not "needs_resume" or ("cause" is not null and "cause_at" is not null))),
	CONSTRAINT "whatsapp_session_warning_check" CHECK ("warning" ~ '^[a-z0-9_]{1,64}$'),
	CONSTRAINT "whatsapp_session_version_check" CHECK ("version" > 0)
);
--> statement-breakpoint
CREATE TABLE "whatsapp_test" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"command_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"phone_e164" text NOT NULL,
	"state" text DEFAULT 'waiting_opt_in' NOT NULL,
	"message_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "whatsapp_test_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "whatsapp_test_phone_check" CHECK ("phone_e164" ~ '^\+[1-9][0-9]{7,14}$'),
	CONSTRAINT "whatsapp_test_state_check" CHECK ("state" in ('waiting_opt_in', 'sending', 'sent', 'delivered', 'failed')),
	CONSTRAINT "whatsapp_test_message_key_check" CHECK ("message_key" ~ '^[0-9A-Za-z]{1,128}$')
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "phone_verified_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "messaging_daily_tenant_id_day_key" ON "messaging_daily" ("tenant_id","day");--> statement-breakpoint
CREATE UNIQUE INDEX "phone_claim_code_hmac_key" ON "phone_claim" ("code_hmac");--> statement-breakpoint
CREATE INDEX "phone_claim_device_hmac_created_at_idx" ON "phone_claim" ("device_hmac","created_at");--> statement-breakpoint
CREATE INDEX "phone_claim_expires_at_idx" ON "phone_claim" ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "phone_proof_code_hmac_key" ON "phone_proof" ("code_hmac");--> statement-breakpoint
CREATE INDEX "phone_proof_device_hmac_created_at_idx" ON "phone_proof" ("device_hmac","created_at");--> statement-breakpoint
CREATE INDEX "phone_proof_ip_hmac_created_at_idx" ON "phone_proof" ("ip_hmac","created_at");--> statement-breakpoint
CREATE INDEX "phone_proof_user_id_idx" ON "phone_proof" ("user_id");--> statement-breakpoint
CREATE INDEX "phone_proof_expires_at_idx" ON "phone_proof" ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "platform_inbound_event_hash_key" ON "platform_inbound" ("event_hash");--> statement-breakpoint
CREATE INDEX "platform_inbound_sender_hmac_received_at_idx" ON "platform_inbound" ("sender_hmac","received_at");--> statement-breakpoint
CREATE INDEX "platform_inbound_received_at_idx" ON "platform_inbound" ("received_at");--> statement-breakpoint
CREATE UNIQUE INDEX "verified_phone_tenant_id_phone_e164_key" ON "verified_phone" ("tenant_id","phone_e164");--> statement-breakpoint
CREATE UNIQUE INDEX "whatsapp_opt_in_tenant_id_number_e164_phone_e164_key" ON "whatsapp_opt_in" ("tenant_id","number_e164","phone_e164");--> statement-breakpoint
CREATE INDEX "whatsapp_opt_in_tenant_id_state_state_at_idx" ON "whatsapp_opt_in" ("tenant_id","state","state_at");--> statement-breakpoint
CREATE UNIQUE INDEX "whatsapp_risk_acceptance_tenant_id_command_id_key" ON "whatsapp_risk_acceptance" ("tenant_id","command_id");--> statement-breakpoint
CREATE UNIQUE INDEX "whatsapp_seen_tenant_id_event_hash_key" ON "whatsapp_seen" ("tenant_id","event_hash");--> statement-breakpoint
CREATE INDEX "whatsapp_seen_tenant_id_seen_at_idx" ON "whatsapp_seen" ("tenant_id","seen_at");--> statement-breakpoint
CREATE UNIQUE INDEX "whatsapp_test_tenant_id_command_id_key" ON "whatsapp_test" ("tenant_id","command_id");--> statement-breakpoint
CREATE INDEX "whatsapp_test_tenant_id_message_key_idx" ON "whatsapp_test" ("tenant_id","message_key");--> statement-breakpoint
ALTER TABLE "messaging_daily" ADD CONSTRAINT "messaging_daily_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "messaging_stop" ADD CONSTRAINT "messaging_stop_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "phone_proof" ADD CONSTRAINT "phone_proof_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "verified_phone" ADD CONSTRAINT "verified_phone_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "whatsapp_opt_in" ADD CONSTRAINT "whatsapp_opt_in_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "whatsapp_risk_acceptance" ADD CONSTRAINT "whatsapp_risk_acceptance_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "whatsapp_seen" ADD CONSTRAINT "whatsapp_seen_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "whatsapp_session" ADD CONSTRAINT "whatsapp_session_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "whatsapp_test" ADD CONSTRAINT "whatsapp_test_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_phone_verified_check" CHECK (coalesce("phone_number_verified", false) = ("phone_verified_at" is not null));--> statement-breakpoint
ALTER TABLE "realtime_outbox" DROP CONSTRAINT "realtime_outbox_channel_check", ADD CONSTRAINT "realtime_outbox_channel_check" CHECK ("channel" ~ '^(queue|clinical|screen|member):[0-9a-f-]{36}:[0-9a-f-]{36}$' and split_part("channel", ':', 2) = "tenant_id"::text);
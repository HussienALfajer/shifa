CREATE TABLE "queue_screen" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"branch_id" uuid NOT NULL,
	"name" text NOT NULL,
	"show_by" text NOT NULL,
	"member_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"room_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"token_hash" text,
	"device_kind" text,
	"paired_at" timestamp with time zone,
	"pair_failures" integer DEFAULT 0 NOT NULL,
	"pair_window_start" timestamp with time zone,
	"last_seen_at" timestamp with time zone,
	"last_seen_live" boolean DEFAULT false NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "queue_screen_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "queue_screen_show_by_check" CHECK ("show_by" in ('doctor', 'room')),
	CONSTRAINT "queue_screen_items_check" CHECK (case "show_by" when 'doctor'
        then cardinality("member_ids") between 1 and 8 and cardinality("room_ids") = 0
        else cardinality("room_ids") between 1 and 8 and cardinality("member_ids") = 0 end),
	CONSTRAINT "queue_screen_device_kind_check" CHECK ("device_kind" is null or "device_kind" in ('android_tv', 'fully_kiosk', 'browser', 'other')),
	CONSTRAINT "queue_screen_token_hash_check" CHECK ("token_hash" is null or "token_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "queue_screen_paired_check" CHECK (("token_hash" is null) = ("paired_at" is null)),
	CONSTRAINT "queue_screen_pair_failures_check" CHECK ("pair_failures" >= 0),
	CONSTRAINT "queue_screen_name_check" CHECK (char_length("name") between 1 and 40)
);
--> statement-breakpoint
CREATE TABLE "screen_pairing" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"code_hmac" text NOT NULL,
	"poll_hash" text NOT NULL,
	"ip_hmac" text NOT NULL,
	"device_kind" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"paired_at" timestamp with time zone,
	"sealed" text,
	"delivered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "screen_pairing_code_hmac_check" CHECK ("code_hmac" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "screen_pairing_poll_hash_check" CHECK ("poll_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "screen_pairing_ip_hmac_check" CHECK ("ip_hmac" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "screen_pairing_device_kind_check" CHECK ("device_kind" in ('android_tv', 'fully_kiosk', 'browser', 'other')),
	CONSTRAINT "screen_pairing_sealed_check" CHECK ("sealed" is null or ("paired_at" is not null and "delivered_at" is null))
);
--> statement-breakpoint
CREATE INDEX "queue_screen_tenant_id_branch_id_idx" ON "queue_screen" ("tenant_id","branch_id");--> statement-breakpoint
CREATE UNIQUE INDEX "queue_screen_branch_name_key" ON "queue_screen" ("tenant_id","branch_id",lower("name")) WHERE "revoked_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "screen_pairing_code_hmac_key" ON "screen_pairing" ("code_hmac");--> statement-breakpoint
CREATE UNIQUE INDEX "screen_pairing_poll_hash_key" ON "screen_pairing" ("poll_hash");--> statement-breakpoint
CREATE INDEX "screen_pairing_ip_hmac_created_at_idx" ON "screen_pairing" ("ip_hmac","created_at");--> statement-breakpoint
CREATE INDEX "screen_pairing_expires_at_idx" ON "screen_pairing" ("expires_at");--> statement-breakpoint
ALTER TABLE "queue_screen" ADD CONSTRAINT "queue_screen_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "queue_screen" ADD CONSTRAINT "queue_screen_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");
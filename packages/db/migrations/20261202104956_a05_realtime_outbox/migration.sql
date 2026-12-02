CREATE TABLE "realtime_outbox" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"channel" text NOT NULL,
	"payload" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "realtime_outbox_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "realtime_outbox_channel_check" CHECK ("channel" ~ '^(queue|screen):[0-9a-f-]{36}:[0-9a-f-]{36}$' and split_part("channel", ':', 2) = "tenant_id"::text),
	CONSTRAINT "realtime_outbox_payload_check" CHECK (jsonb_typeof("payload") = 'object'),
	CONSTRAINT "realtime_outbox_attempts_check" CHECK ("attempts" >= 0)
);
--> statement-breakpoint
CREATE INDEX "realtime_outbox_tenant_id_next_attempt_at_idx" ON "realtime_outbox" ("tenant_id","next_attempt_at");--> statement-breakpoint
ALTER TABLE "realtime_outbox" ADD CONSTRAINT "realtime_outbox_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");
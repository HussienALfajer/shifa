CREATE TABLE "queue_ticket_token" (
	"id" uuid PRIMARY KEY,
	"tenant_id" uuid NOT NULL,
	"appointment_id" uuid NOT NULL,
	"queue_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"origin" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "queue_ticket_token_hash_check" CHECK ("token_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "queue_ticket_token_id_check" CHECK ("id" = substr("token_hash", 1, 32)::uuid),
	CONSTRAINT "queue_ticket_token_origin_check" CHECK ("origin" in ('server', 'provisional'))
);
--> statement-breakpoint
CREATE INDEX "queue_ticket_token_tenant_id_appointment_id_idx" ON "queue_ticket_token" ("tenant_id","appointment_id");--> statement-breakpoint
CREATE INDEX "queue_ticket_token_tenant_id_expires_at_idx" ON "queue_ticket_token" ("tenant_id","expires_at");--> statement-breakpoint
ALTER TABLE "queue_ticket_token" ADD CONSTRAINT "queue_ticket_token_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "queue_ticket_token" ADD CONSTRAINT "queue_ticket_token_appointment_fk" FOREIGN KEY ("tenant_id","appointment_id") REFERENCES "appointment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_ticket_token" ADD CONSTRAINT "queue_ticket_token_occurrence_fk" FOREIGN KEY ("tenant_id","queue_id") REFERENCES "queue_occurrence"("tenant_id","id");
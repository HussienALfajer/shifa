CREATE TABLE "billing_device_counter" (
	"tenant_id" uuid,
	"device_id" uuid,
	"next_invoice" integer DEFAULT 1 NOT NULL,
	"next_receipt" integer DEFAULT 1 NOT NULL,
	"snapshot_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "billing_device_counter_pkey" PRIMARY KEY("tenant_id","device_id"),
	CONSTRAINT "billing_device_counter_check" CHECK ("next_invoice" between 1 and 1000000 and "next_receipt" between 1 and 1000000)
);
--> statement-breakpoint
ALTER TABLE "cash_movement" ADD COLUMN "late" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "provisional_device_id" uuid;--> statement-breakpoint
ALTER TABLE "receipt" ADD COLUMN "provisional_device_id" uuid;--> statement-breakpoint
ALTER TABLE "receipt" ADD COLUMN "late" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "invoice_tenant_id_provisional_key" ON "invoice" ("tenant_id","provisional_device_id","provisional_number") WHERE "provisional_number" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "receipt_tenant_id_provisional_key" ON "receipt" ("tenant_id","provisional_device_id","provisional_number") WHERE "provisional_number" is not null;--> statement-breakpoint
ALTER TABLE "billing_device_counter" ADD CONSTRAINT "billing_device_counter_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "billing_device_counter" ADD CONSTRAINT "billing_device_counter_device_fk" FOREIGN KEY ("tenant_id","device_id") REFERENCES "member_device"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_provisional_device_fk" FOREIGN KEY ("tenant_id","provisional_device_id") REFERENCES "member_device"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_provisional_device_fk" FOREIGN KEY ("tenant_id","provisional_device_id") REFERENCES "member_device"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_provisional_check" CHECK (("provisional_number" is null) = ("provisional_device_id" is null) and ("provisional_number" is null or "provisional_number" > 0));--> statement-breakpoint
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_provisional_check" CHECK (("provisional_number" is null) = ("provisional_device_id" is null) and (not "late" or ("offline" and "session_id" is not null)));--> statement-breakpoint
ALTER TABLE "offline_change" DROP CONSTRAINT "offline_change_entity_check", ADD CONSTRAINT "offline_change_entity_check" CHECK ("entity" in ('appointment', 'queue', 'patient', 'doctor_day', 'invoice', 'receipt', 'rate', 'service', 'session'));--> statement-breakpoint
ALTER TABLE "offline_command" DROP CONSTRAINT "offline_command_type_check", ADD CONSTRAINT "offline_command_type_check" CHECK ("type" in ('register_patient', 'add_walk_in', 'arrive', 'no_show', 'undo_no_show', 'next', 'recall', 'call', 'back_to_waiting', 'reopen', 'emergency', 'move', 'delay', 'clear_delay', 'room', 'issue_invoice', 'pay', 'deposit', 'refund'));
ALTER TABLE "document_counter" ADD COLUMN "id" uuid DEFAULT uuidv7();--> statement-breakpoint
ALTER TABLE "prescription_line" ADD COLUMN "ack_item_revisions" integer[];--> statement-breakpoint
ALTER TABLE "prescription_line" ADD COLUMN "ack_state" text;--> statement-breakpoint
ALTER TABLE "prescription_line" ADD COLUMN "to_medications" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "document_counter" DROP CONSTRAINT "document_counter_pkey";--> statement-breakpoint
ALTER TABLE "document_counter" ADD CONSTRAINT "document_counter_pkey" PRIMARY KEY("tenant_id","id");--> statement-breakpoint
ALTER TABLE "document_counter" ADD CONSTRAINT "document_counter_tenant_id_kind_year_key" UNIQUE("tenant_id","kind","year");--> statement-breakpoint
ALTER TABLE "prescription_line" DROP CONSTRAINT "prescription_line_ack_check", ADD CONSTRAINT "prescription_line_ack_check" CHECK (num_nulls("ack_reason", "ack_at", "ack_by", "ack_item_ids", "ack_item_revisions", "ack_state") in (0, 6) and ("ack_reason" is null or (char_length("ack_reason") between 1 and 200 and cardinality("ack_item_ids") between 1 and 300 and cardinality("ack_item_revisions") = cardinality("ack_item_ids") and "ack_state" in ('match', 'related'))));
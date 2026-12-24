CREATE TABLE "document_pdf" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"document_id" uuid NOT NULL,
	"file_id" uuid,
	"stored_at" timestamp with time zone,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone NOT NULL,
	CONSTRAINT "document_pdf_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "document_pdf_tenant_id_document_id_key" UNIQUE("tenant_id","document_id"),
	CONSTRAINT "document_pdf_check" CHECK (("file_id" is null) = ("stored_at" is null) and "attempts" >= 0)
);
--> statement-breakpoint
CREATE TABLE "document_print" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"document_id" uuid NOT NULL,
	"command_id" uuid NOT NULL,
	"mark" text NOT NULL,
	"printed_by" uuid NOT NULL,
	"printed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "document_print_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "document_print_tenant_id_command_id_key" UNIQUE("tenant_id","command_id"),
	CONSTRAINT "document_print_check" CHECK ("mark" in ('original', 'copy', 'cancelled'))
);
--> statement-breakpoint
ALTER TABLE "clinical_document" ADD COLUMN "recovered_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "clinical_document" ADD COLUMN "recovered_by" uuid;--> statement-breakpoint
CREATE INDEX "document_pdf_tenant_id_next_attempt_at_owed_idx" ON "document_pdf" ("tenant_id","next_attempt_at") WHERE "file_id" is null;--> statement-breakpoint
CREATE INDEX "document_print_tenant_id_document_id_printed_at_idx" ON "document_print" ("tenant_id","document_id","printed_at");--> statement-breakpoint
ALTER TABLE "document_pdf" ADD CONSTRAINT "document_pdf_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "document_pdf" ADD CONSTRAINT "document_pdf_document_fk" FOREIGN KEY ("tenant_id","document_id") REFERENCES "clinical_document"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "document_pdf" ADD CONSTRAINT "document_pdf_file_fk" FOREIGN KEY ("tenant_id","file_id") REFERENCES "stored_file"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "document_print" ADD CONSTRAINT "document_print_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "document_print" ADD CONSTRAINT "document_print_document_fk" FOREIGN KEY ("tenant_id","document_id") REFERENCES "clinical_document"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_document" ADD CONSTRAINT "clinical_document_recovered_check" CHECK (("recovered_at" is null) = ("recovered_by" is null) and ("recovered_at" is null or "state" = 'cancelled'));--> statement-breakpoint
ALTER TABLE "clinical_command" DROP CONSTRAINT "clinical_command_kind_check", ADD CONSTRAINT "clinical_command_kind_check" CHECK ("kind" in ('visit_open', 'note_save', 'vitals_record', 'vitals_correct', 'diagnosis_add', 'service_add', 'phrase_used', 'addendum_add', 'attachment_add', 'clinic_drug_add', 'prescription_add', 'prescription_save', 'prescription_issue', 'document_cancel', 'document_recover', 'rx_template_add'));--> statement-breakpoint
ALTER TABLE "stored_file" DROP CONSTRAINT "stored_file_check", ADD CONSTRAINT "stored_file_check" CHECK ("purpose" in ('attachment', 'expense_photo', 'logo', 'signature', 'stamp', 'document') and "mime" in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf') and "size" between 1 and 20971520);
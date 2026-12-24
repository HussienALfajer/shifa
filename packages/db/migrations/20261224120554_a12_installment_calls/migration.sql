CREATE TABLE "installment_call" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"installment_id" uuid NOT NULL,
	"result" text NOT NULL,
	"promised_on" date,
	"command_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "installment_call_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "installment_call_tenant_id_command_id_key" UNIQUE("tenant_id","command_id"),
	CONSTRAINT "installment_call_result_check" CHECK ("result" in ('promised', 'no_answer', 'wrong_number') and ("result" = 'promised') = ("promised_on" is not null))
);
--> statement-breakpoint
CREATE INDEX "cash_movement_tenant_id_created_at_expense_idx" ON "cash_movement" ("tenant_id","created_at") WHERE "kind" = 'expense';--> statement-breakpoint
CREATE INDEX "cash_session_tenant_id_branch_id_counted_at_idx" ON "cash_session" ("tenant_id","branch_id","counted_at") WHERE "counted_at" is not null;--> statement-breakpoint
CREATE INDEX "installment_call_tenant_id_installment_id_created_at_idx" ON "installment_call" ("tenant_id","installment_id","created_at");--> statement-breakpoint
CREATE INDEX "invoice_tenant_id_branch_id_issued_at_idx" ON "invoice" ("tenant_id","branch_id","issued_at") WHERE "issued_at" is not null;--> statement-breakpoint
CREATE INDEX "invoice_tenant_id_branch_id_voided_at_idx" ON "invoice" ("tenant_id","branch_id","voided_at") WHERE "voided_at" is not null;--> statement-breakpoint
CREATE INDEX "patient_tenant_id_created_at_idx" ON "patient" ("tenant_id","created_at");--> statement-breakpoint
CREATE INDEX "plan_bundle_application_tenant_id_follow_up_on_idx" ON "plan_bundle_application" ("tenant_id","follow_up_on") WHERE "follow_up_on" is not null and "undone_at" is null;--> statement-breakpoint
CREATE INDEX "receipt_tenant_id_branch_id_created_at_idx" ON "receipt" ("tenant_id","branch_id","created_at");--> statement-breakpoint
ALTER TABLE "installment_call" ADD CONSTRAINT "installment_call_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "installment_call" ADD CONSTRAINT "installment_call_installment_fk" FOREIGN KEY ("tenant_id","installment_id") REFERENCES "installment"("tenant_id","id");
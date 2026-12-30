CREATE TABLE "invoice_line_doctor" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"invoice_line_id" uuid NOT NULL,
	"doctor_member_id" uuid NOT NULL,
	"since" timestamp with time zone NOT NULL,
	"created_by" uuid NOT NULL,
	CONSTRAINT "invoice_line_doctor_pkey" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
CREATE TABLE "invoice_reduction" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"invoice_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"amount_minor" bigint NOT NULL,
	"reason" text NOT NULL,
	"excess_as" text,
	"excess_minor" bigint,
	"receipt_id" uuid,
	"command_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "invoice_reduction_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "invoice_reduction_tenant_id_invoice_id_number_key" UNIQUE("tenant_id","invoice_id","number"),
	CONSTRAINT "invoice_reduction_tenant_id_invoice_id_id_key" UNIQUE("tenant_id","invoice_id","id"),
	CONSTRAINT "invoice_reduction_check" CHECK ("number" >= 1 and "amount_minor" >= 0 and char_length("reason") between 1 and 500 and "reason" = btrim("reason")),
	CONSTRAINT "invoice_reduction_excess_check" CHECK (num_nulls("excess_as", "excess_minor", "receipt_id") in (0, 3) and ("excess_as" is null or ("excess_as" in ('refund', 'credit') and "excess_minor" > 0)))
);
--> statement-breakpoint
CREATE TABLE "invoice_reduction_line" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"reduction_id" uuid NOT NULL,
	"invoice_id" uuid NOT NULL,
	"invoice_line_id" uuid NOT NULL,
	"units" integer NOT NULL,
	"amount_minor" bigint NOT NULL,
	"base_minor" bigint,
	CONSTRAINT "invoice_reduction_line_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "invoice_reduction_line_reduction_id_line_id_key" UNIQUE("tenant_id","reduction_id","invoice_line_id"),
	CONSTRAINT "invoice_reduction_line_check" CHECK ("units" between 1 and 99 and "amount_minor" >= 0 and ("base_minor" is null or "base_minor" >= 0))
);
--> statement-breakpoint
CREATE TABLE "dental_charge" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"plan_item_id" uuid,
	"done_id" uuid,
	"by" text NOT NULL,
	"units" integer NOT NULL,
	"invoice_id" uuid NOT NULL,
	"line_id" uuid,
	"command_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"ended_how" text,
	CONSTRAINT "dental_charge_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "dental_charge_check" CHECK ("by" in ('visit', 'agreement', 'extra') and "units" between 1 and 99 and ("ended_at" is null) = ("ended_how" is null) and ("ended_how" is null or "ended_how" in ('undone', 'voided', 'reduced'))),
	CONSTRAINT "dental_charge_line_check" CHECK (("line_id" is null) = ("ended_how" is not distinct from 'undone')),
	CONSTRAINT "dental_charge_by_check" CHECK (case "by" when 'agreement' then "plan_item_id" is not null and "done_id" is null else "done_id" is not null end)
);
--> statement-breakpoint
CREATE TABLE "dental_done" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"visit_id" uuid NOT NULL,
	"command_id" uuid NOT NULL,
	"part" integer NOT NULL,
	"doctor_member_id" uuid NOT NULL,
	"done_on" date NOT NULL,
	"plan_item_id" uuid,
	"service_id" uuid,
	"units" integer NOT NULL,
	"teeth" integer[] NOT NULL,
	"how" text NOT NULL,
	"undone_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dental_done_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "dental_done_tenant_id_command_id_part_key" UNIQUE("tenant_id","command_id","part"),
	CONSTRAINT "dental_done_check" CHECK ("part" between 0 and 99 and "units" between 1 and 99 and cardinality("teeth") <= 52 and "how" in ('added', 'in_agreement', 'free', 'waits_for_price', 'waits_for_review'))
);
--> statement-breakpoint
CREATE TABLE "dental_done_record" (
	"tenant_id" uuid,
	"done_id" uuid,
	"record_id" uuid,
	"planned" boolean NOT NULL,
	"done" boolean DEFAULT true NOT NULL,
	"held" boolean DEFAULT true NOT NULL,
	CONSTRAINT "dental_done_record_pkey" PRIMARY KEY("tenant_id","done_id","record_id"),
	CONSTRAINT "dental_done_record_check" CHECK ("held" or not "done")
);
--> statement-breakpoint
CREATE TABLE "dental_review" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"branch_id" uuid NOT NULL,
	"cause" text NOT NULL,
	"done_id" uuid,
	"charge_id" uuid,
	"units" integer NOT NULL,
	"day" date NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"ended_how" text,
	"ended_by" uuid,
	"reason" text,
	CONSTRAINT "dental_review_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "dental_review_check" CHECK ("cause" in ('not_charged', 'not_done', 'impossible', 'no_price') and "units" between 1 and 99 and case when "cause" in ('not_charged', 'no_price') then "done_id" is not null and "charge_id" is null else "charge_id" is not null and "done_id" is null end),
	CONSTRAINT "dental_review_ended_check" CHECK (num_nulls("ended_at", "ended_how", "ended_by") in (0, 3) and ("ended_how" is null or "ended_how" in ('charge', 'reduce', 'leave', 'gone')) and ("reason" is not null) = ("ended_how" is not null and "ended_how" in ('reduce', 'leave')) and ("reason" is null or (char_length("reason") between 1 and 500 and "reason" = btrim("reason"))))
);
--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "reduced_minor" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "invoice_line" ADD COLUMN "treatment" text;--> statement-breakpoint
ALTER TABLE "payment_allocation" ADD COLUMN "doctor_member_id" uuid;--> statement-breakpoint
ALTER TABLE "payment_allocation" ADD COLUMN "reduction_id" uuid;--> statement-breakpoint
DROP INDEX "invoice_tenant_id_appointment_id_draft_key";--> statement-breakpoint
CREATE UNIQUE INDEX "invoice_tenant_id_appointment_id_draft_key" ON "invoice" ("tenant_id","appointment_id","currency") WHERE "state" = 'draft' and "appointment_id" is not null;--> statement-breakpoint
DROP INDEX "invoice_tenant_id_visit_id_draft_key";--> statement-breakpoint
CREATE UNIQUE INDEX "invoice_tenant_id_visit_id_draft_key" ON "invoice" ("tenant_id","visit_id","currency") WHERE "state" = 'draft' and "visit_id" is not null;--> statement-breakpoint
CREATE INDEX "invoice_line_doctor_tenant_id_invoice_line_id_since_idx" ON "invoice_line_doctor" ("tenant_id","invoice_line_id","since");--> statement-breakpoint
CREATE INDEX "invoice_reduction_tenant_id_command_id_idx" ON "invoice_reduction" ("tenant_id","command_id");--> statement-breakpoint
CREATE INDEX "invoice_reduction_tenant_id_created_at_idx" ON "invoice_reduction" ("tenant_id","created_at");--> statement-breakpoint
CREATE INDEX "invoice_reduction_line_tenant_id_line_id_idx" ON "invoice_reduction_line" ("tenant_id","invoice_line_id");--> statement-breakpoint
CREATE INDEX "invoice_reduction_line_tenant_id_invoice_id_idx" ON "invoice_reduction_line" ("tenant_id","invoice_id");--> statement-breakpoint
CREATE INDEX "payment_allocation_tenant_id_reduction_id_idx" ON "payment_allocation" ("tenant_id","reduction_id") WHERE "reduction_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "dental_charge_tenant_id_plan_item_id_live_key" ON "dental_charge" ("tenant_id","plan_item_id") WHERE "ended_at" is null and "by" <> 'extra';--> statement-breakpoint
CREATE UNIQUE INDEX "dental_charge_tenant_id_done_id_live_key" ON "dental_charge" ("tenant_id","done_id") WHERE "ended_at" is null and "by" <> 'extra';--> statement-breakpoint
CREATE UNIQUE INDEX "dental_charge_tenant_id_line_id_live_key" ON "dental_charge" ("tenant_id","line_id") WHERE "ended_at" is null;--> statement-breakpoint
CREATE INDEX "dental_charge_tenant_id_plan_item_id_idx" ON "dental_charge" ("tenant_id","plan_item_id");--> statement-breakpoint
CREATE INDEX "dental_charge_tenant_id_line_id_idx" ON "dental_charge" ("tenant_id","line_id");--> statement-breakpoint
CREATE INDEX "dental_charge_tenant_id_done_id_idx" ON "dental_charge" ("tenant_id","done_id");--> statement-breakpoint
CREATE INDEX "dental_charge_tenant_id_invoice_id_idx" ON "dental_charge" ("tenant_id","invoice_id");--> statement-breakpoint
CREATE INDEX "dental_charge_tenant_id_command_id_idx" ON "dental_charge" ("tenant_id","command_id");--> statement-breakpoint
CREATE INDEX "dental_done_tenant_id_visit_id_idx" ON "dental_done" ("tenant_id","visit_id");--> statement-breakpoint
CREATE INDEX "dental_done_tenant_id_plan_item_id_idx" ON "dental_done" ("tenant_id","plan_item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "dental_done_record_tenant_id_record_id_held_key" ON "dental_done_record" ("tenant_id","record_id") WHERE "held";--> statement-breakpoint
CREATE UNIQUE INDEX "dental_review_tenant_id_done_id_open_key" ON "dental_review" ("tenant_id","done_id") WHERE "ended_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "dental_review_tenant_id_charge_id_open_key" ON "dental_review" ("tenant_id","charge_id") WHERE "ended_at" is null;--> statement-breakpoint
CREATE INDEX "dental_review_tenant_id_branch_id_open_idx" ON "dental_review" ("tenant_id","branch_id","opened_at") WHERE "ended_at" is null;--> statement-breakpoint
ALTER TABLE "invoice_line_doctor" ADD CONSTRAINT "invoice_line_doctor_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "invoice_line_doctor" ADD CONSTRAINT "invoice_line_doctor_line_fk" FOREIGN KEY ("tenant_id","invoice_line_id") REFERENCES "invoice_line"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice_line_doctor" ADD CONSTRAINT "invoice_line_doctor_doctor_fk" FOREIGN KEY ("tenant_id","doctor_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice_reduction" ADD CONSTRAINT "invoice_reduction_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "invoice_reduction" ADD CONSTRAINT "invoice_reduction_invoice_fk" FOREIGN KEY ("tenant_id","invoice_id") REFERENCES "invoice"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice_reduction" ADD CONSTRAINT "invoice_reduction_receipt_fk" FOREIGN KEY ("tenant_id","receipt_id") REFERENCES "receipt"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice_reduction_line" ADD CONSTRAINT "invoice_reduction_line_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "invoice_reduction_line" ADD CONSTRAINT "invoice_reduction_line_reduction_fk" FOREIGN KEY ("tenant_id","invoice_id","reduction_id") REFERENCES "invoice_reduction"("tenant_id","invoice_id","id");--> statement-breakpoint
ALTER TABLE "invoice_reduction_line" ADD CONSTRAINT "invoice_reduction_line_line_fk" FOREIGN KEY ("tenant_id","invoice_line_id") REFERENCES "invoice_line"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "payment_allocation" ADD CONSTRAINT "payment_allocation_doctor_fk" FOREIGN KEY ("tenant_id","doctor_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "payment_allocation" ADD CONSTRAINT "payment_allocation_reduction_fk" FOREIGN KEY ("tenant_id","invoice_id","reduction_id") REFERENCES "invoice_reduction"("tenant_id","invoice_id","id");--> statement-breakpoint
ALTER TABLE "dental_charge" ADD CONSTRAINT "dental_charge_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_charge" ADD CONSTRAINT "dental_charge_plan_item_fk" FOREIGN KEY ("tenant_id","plan_item_id") REFERENCES "dental_plan_item"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_charge" ADD CONSTRAINT "dental_charge_done_fk" FOREIGN KEY ("tenant_id","done_id") REFERENCES "dental_done"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_charge" ADD CONSTRAINT "dental_charge_invoice_fk" FOREIGN KEY ("tenant_id","invoice_id") REFERENCES "invoice"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_charge" ADD CONSTRAINT "dental_charge_line_fk" FOREIGN KEY ("tenant_id","line_id") REFERENCES "invoice_line"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_done" ADD CONSTRAINT "dental_done_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_done" ADD CONSTRAINT "dental_done_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_done" ADD CONSTRAINT "dental_done_doctor_fk" FOREIGN KEY ("tenant_id","doctor_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_done" ADD CONSTRAINT "dental_done_plan_item_fk" FOREIGN KEY ("tenant_id","plan_item_id") REFERENCES "dental_plan_item"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_done" ADD CONSTRAINT "dental_done_service_fk" FOREIGN KEY ("tenant_id","service_id") REFERENCES "service"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_done_record" ADD CONSTRAINT "dental_done_record_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_done_record" ADD CONSTRAINT "dental_done_record_done_fk" FOREIGN KEY ("tenant_id","done_id") REFERENCES "dental_done"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_review" ADD CONSTRAINT "dental_review_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_review" ADD CONSTRAINT "dental_review_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_review" ADD CONSTRAINT "dental_review_done_fk" FOREIGN KEY ("tenant_id","done_id") REFERENCES "dental_done"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_review" ADD CONSTRAINT "dental_review_charge_fk" FOREIGN KEY ("tenant_id","charge_id") REFERENCES "dental_charge"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_reduced_check" CHECK ("reduced_minor" between 0 and "total_minor" and ("reduced_minor" = 0 or "state" not in ('draft', 'voided')));--> statement-breakpoint
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_treatment_check" CHECK ("treatment" is null or ("treatment" in ('plan', 'chair') and "rate_id" is null));--> statement-breakpoint
ALTER TABLE "billing_command" DROP CONSTRAINT "billing_command_kind_check", ADD CONSTRAINT "billing_command_kind_check" CHECK ("kind" in ('invoice_open', 'invoice_issue', 'payment', 'deposit', 'refund', 'expense', 'safe_deposit', 'float_adjustment', 'treatments_pick', 'prices_set', 'plan_agreement', 'plan_stop', 'review_end'));--> statement-breakpoint
ALTER TABLE "doctor_statement_line" DROP CONSTRAINT "doctor_statement_line_codes_check", ADD CONSTRAINT "doctor_statement_line_codes_check" CHECK ("kind" in ('line', 'adjustment') and ("kind" = 'adjustment') = ("cause" is not null) and ("cause" is null or "cause" in ('refund', 'late_receipt', 'lab_cost', 'reduction')) and "month" ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' and "own_currency" in ('SYP', 'TRY', 'USD') and "position" >= 0);--> statement-breakpoint
ALTER TABLE "dental_plan_item" DROP CONSTRAINT "dental_plan_item_check", ADD CONSTRAINT "dental_plan_item_check" CHECK ("answer" in ('yes', 'no', 'open') and "phase" between 0 and 9 and "position" >= 0 and ("dropped_at" is null or ("answer" <> 'yes' and "cancelled_at" is null)));
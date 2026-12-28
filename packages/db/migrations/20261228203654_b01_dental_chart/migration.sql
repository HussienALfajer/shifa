CREATE TABLE "dental_favourite" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"member_id" uuid NOT NULL,
	"adult" text[] NOT NULL,
	"child" text[] NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dental_favourite_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "dental_favourite_check" CHECK (cardinality("adult") <= 9 and cardinality("child") <= 9 and array_to_string("adult" || "child", ' ', '?') ~ '^[a-z0-9_ ]*$')
);
--> statement-breakpoint
CREATE TABLE "tooth_event" (
	"tenant_id" uuid,
	"id" uuid,
	"visit_id" uuid NOT NULL,
	"command_id" uuid NOT NULL,
	"command" text NOT NULL,
	"subject" text NOT NULL,
	"record_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"kind" text NOT NULL,
	"tooth" integer,
	"beside" boolean NOT NULL,
	"area" text,
	"item" text,
	"status" text,
	"surfaces" text[],
	"detail" text,
	"detail_text" text,
	"reason" text,
	"reason_text" text,
	"referred" boolean,
	"group_id" uuid,
	"role" text,
	"done_on" date,
	"text" text,
	"diagnosis_kind" text,
	"dentition" text,
	"milk_teeth" integer[],
	"ended_how" text,
	"ended_reason" text,
	"ended_surfaces" text[],
	"ended_by_record_id" uuid,
	"undoes" uuid,
	"day" date NOT NULL,
	"written_by" uuid NOT NULL,
	"written_at" timestamp with time zone NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "tooth_event_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "tooth_event_words_check" CHECK ("command" in ('add', 'change', 'remove', 'mark_done', 'mark_wrong', 'note', 'diagnosis', 'dentition', 'undo') and "subject" in ('tooth', 'note', 'diagnosis', 'dentition') and "kind" in ('added', 'changed', 'marked_done', 'ended', 'undone') and "position" >= 0 and "version" >= 1 and ("version" = 1) = ("kind" = 'added')),
	CONSTRAINT "tooth_event_place_check" CHECK (("tooth" is null or ("tooth" / 10 between 1 and 8 and "tooth" % 10 between 1 and case when "tooth" > 50 then 5 else 8 end)) and ("area" is null or "area" in ('mouth', 'upper', 'lower', 'q1', 'q2', 'q3', 'q4')) and case "subject" when 'tooth' then ("tooth" is null) <> ("area" is null) when 'dentition' then "tooth" is null and "area" is null else "tooth" is not null and "area" is null end and (not "beside" or ("subject" = 'tooth' and "tooth" is not null))),
	CONSTRAINT "tooth_event_values_check" CHECK (("item" is not null) = ("subject" = 'tooth' and "kind" in ('added', 'changed', 'marked_done')) and ("item" is null) = ("status" is null) and ("item" is null) = ("surfaces" is null) and ("item" is null) = ("referred" is null) and ("item" is not null or ("detail" is null and "detail_text" is null and "reason" is null and "reason_text" is null and "group_id" is null and "role" is null and "done_on" is null)) and ("group_id" is null) = ("role" is null) and ("text" is not null) = ("subject" in ('note', 'diagnosis') and "kind" in ('added', 'changed')) and ("diagnosis_kind" is not null) = ("subject" = 'diagnosis' and "kind" in ('added', 'changed')) and ("dentition" is not null) = ("subject" = 'dentition' and "kind" = 'added') and ("dentition" is null) = ("milk_teeth" is null)),
	CONSTRAINT "tooth_event_shape_check" CHECK (("item" is null or "item" ~ '^[a-z][a-z0-9_]{0,39}$') and ("status" is null or "status" in ('finding', 'planned', 'done_here', 'existing', 'here_before', 'elsewhere')) and ("surfaces" is null or "surfaces" <@ array['M', 'O', 'D', 'B', 'L', 'V']::text[]) and ("detail" is null or "detail" ~ '^[a-z][a-z0-9_]{0,39}$') and ("detail_text" is null or char_length("detail_text") between 1 and 80) and ("reason" is null or "reason" ~ '^[a-z][a-z0-9_]{0,39}$') and ("reason_text" is null or char_length("reason_text") between 1 and 80) and ("role" is null or "role" in ('abutment', 'pontic', 'cantilever')) and ("text" is null or char_length("text") between 1 and 300) and ("diagnosis_kind" is null or "diagnosis_kind" in ('pulp', 'apical', 'caries', 'gum')) and ("dentition" is null or "dentition" in ('primary', 'mixed', 'permanent')) and ("milk_teeth" is null or cardinality("milk_teeth") <= 20)),
	CONSTRAINT "tooth_event_end_check" CHECK (("ended_how" is not null) = ("kind" = 'ended') and ("ended_how" is null or "ended_how" in ('replaced', 'done', 'wrong')) and ("ended_how" is not null or ("ended_reason" is null and "ended_surfaces" is null and "ended_by_record_id" is null)) and ("ended_reason" is null or char_length("ended_reason") between 1 and 200) and ("ended_surfaces" is null or "ended_surfaces" <@ array['M', 'O', 'D', 'B', 'L', 'V']::text[]) and ("undoes" is not null) = ("kind" = 'undone'))
);
--> statement-breakpoint
DROP INDEX "audit_event_tenant_id_target_id_at_chart_viewed_idx";--> statement-breakpoint
CREATE INDEX "audit_event_tenant_id_target_id_at_chart_viewed_idx" ON "audit_event" ("tenant_id","target_id","at") WHERE "event" in ('patient.chart_viewed', 'clinical.visit_viewed', 'clinical.chart_viewed', 'clinical.attachment_opened', 'clinical.document_opened', 'dental.chart_viewed');--> statement-breakpoint
CREATE UNIQUE INDEX "dental_favourite_tenant_id_member_id_key" ON "dental_favourite" ("tenant_id","member_id");--> statement-breakpoint
CREATE UNIQUE INDEX "tooth_event_tenant_id_record_id_version_key" ON "tooth_event" ("tenant_id","record_id","version");--> statement-breakpoint
CREATE INDEX "tooth_event_tenant_id_visit_id_idx" ON "tooth_event" ("tenant_id","visit_id");--> statement-breakpoint
ALTER TABLE "dental_favourite" ADD CONSTRAINT "dental_favourite_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_favourite" ADD CONSTRAINT "dental_favourite_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "tooth_event" ADD CONSTRAINT "tooth_event_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "tooth_event" ADD CONSTRAINT "tooth_event_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "tooth_event" ADD CONSTRAINT "tooth_event_undoes_fk" FOREIGN KEY ("tenant_id","undoes") REFERENCES "tooth_event"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_command" DROP CONSTRAINT "clinical_command_kind_check", ADD CONSTRAINT "clinical_command_kind_check" CHECK ("kind" in ('visit_open', 'note_save', 'vitals_record', 'vitals_correct', 'diagnosis_add', 'service_add', 'phrase_used', 'addendum_add', 'attachment_add', 'clinic_drug_add', 'prescription_add', 'prescription_save', 'prescription_issue', 'document_cancel', 'document_recover', 'rx_template_add', 'report_add', 'report_issue', 'bundle_add', 'bundle_copy', 'bundle_apply', 'follow_up_plan', 'release_document', 'release_attachment', 'release_summary', 'release_withdraw', 'teeth_write'));
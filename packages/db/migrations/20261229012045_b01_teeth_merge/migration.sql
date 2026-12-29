CREATE TABLE "tooth_merge" (
	"tenant_id" uuid,
	"merge_id" uuid,
	"visit_id" uuid,
	"kept" boolean NOT NULL,
	"merged_by" uuid NOT NULL,
	"merged_at" timestamp with time zone NOT NULL,
	CONSTRAINT "tooth_merge_pkey" PRIMARY KEY("tenant_id","merge_id","visit_id")
);
--> statement-breakpoint
ALTER TABLE "tooth_event" ADD COLUMN "diagnosis_code" text;--> statement-breakpoint
ALTER TABLE "tooth_event" ADD COLUMN "diagnosis_list_version" text;--> statement-breakpoint
CREATE INDEX "tooth_merge_tenant_id_visit_id_idx" ON "tooth_merge" ("tenant_id","visit_id");--> statement-breakpoint
ALTER TABLE "tooth_merge" ADD CONSTRAINT "tooth_merge_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "tooth_merge" ADD CONSTRAINT "tooth_merge_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "tooth_event" ADD CONSTRAINT "tooth_event_picked_check" CHECK (("diagnosis_code" is null) = ("diagnosis_list_version" is null) and ("diagnosis_code" is null or ("diagnosis_kind" is not null and "diagnosis_code" ~ '^[a-z]+:[a-z-]{1,50}$' and "diagnosis_list_version" ~ '^[0-9a-z.]{1,20}$')));--> statement-breakpoint
ALTER TABLE "clinical_list_change" DROP CONSTRAINT "clinical_list_change_list_key_check", ADD CONSTRAINT "clinical_list_change_list_key_check" CHECK ("list_key" in ('diagnoses', 'allergens', 'phrases', 'vital_ranges', 'drugs', 'rx_templates', 'report_wording', 'dental_diagnoses'));--> statement-breakpoint
ALTER TABLE "clinical_list_review" DROP CONSTRAINT "clinical_list_review_list_key_check", ADD CONSTRAINT "clinical_list_review_list_key_check" CHECK ("list_key" in ('diagnoses', 'allergens', 'phrases', 'vital_ranges', 'drugs', 'rx_templates', 'report_wording', 'dental_diagnoses'));--> statement-breakpoint
ALTER TABLE "tooth_event" DROP CONSTRAINT "tooth_event_words_check", ADD CONSTRAINT "tooth_event_words_check" CHECK ("command" in ('add', 'change', 'remove', 'mark_done', 'mark_wrong', 'note', 'diagnosis', 'dentition', 'undo', 'set_aside', 'settle') and "subject" in ('tooth', 'note', 'diagnosis', 'dentition', 'settled') and "kind" in ('added', 'changed', 'marked_done', 'ended', 'undone') and "position" >= 0 and "version" >= 1 and ("version" = 1) = ("kind" = 'added'));--> statement-breakpoint
ALTER TABLE "tooth_event" DROP CONSTRAINT "tooth_event_place_check", ADD CONSTRAINT "tooth_event_place_check" CHECK (("tooth" is null or ("tooth" / 10 between 1 and 8 and "tooth" % 10 between 1 and case when "tooth" > 50 then 5 else 8 end)) and ("area" is null or "area" in ('mouth', 'upper', 'lower', 'q1', 'q2', 'q3', 'q4')) and case "subject" when 'tooth' then ("tooth" is null) <> ("area" is null) when 'dentition' then "tooth" is null and "area" is null when 'settled' then "area" is null else "tooth" is not null and "area" is null end and (not "beside" or ("subject" = 'tooth' and "tooth" is not null)));
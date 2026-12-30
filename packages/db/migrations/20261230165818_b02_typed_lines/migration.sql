ALTER TABLE "dental_done" ADD COLUMN "typed_service_id" uuid;--> statement-breakpoint
ALTER TABLE "dental_done" ADD COLUMN "typed_units" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "dental_done" ADD COLUMN "typed_by_member_id" uuid;--> statement-breakpoint
ALTER TABLE "dental_done" ADD CONSTRAINT "dental_done_typed_service_fk" FOREIGN KEY ("tenant_id","typed_service_id") REFERENCES "service"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_done" ADD CONSTRAINT "dental_done_typed_by_fk" FOREIGN KEY ("tenant_id","typed_by_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_done" ADD CONSTRAINT "dental_done_typed_check" CHECK ("typed_units" between 0 and 100 and ("typed_units" = 0) = ("typed_service_id" is null) and ("typed_by_member_id" is null or "typed_service_id" is not null));
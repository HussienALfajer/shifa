ALTER TABLE "dental_done" ADD COLUMN "typed_service_id" uuid;--> statement-breakpoint
ALTER TABLE "dental_done" ADD COLUMN "typed_units" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "dental_done" ADD CONSTRAINT "dental_done_typed_service_fk" FOREIGN KEY ("tenant_id","typed_service_id") REFERENCES "service"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_done" ADD CONSTRAINT "dental_done_typed_check" CHECK ("typed_units" between 0 and 100 and ("typed_units" = 0) = ("typed_service_id" is null));
CREATE TABLE "appointment_type" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"name_key" text NOT NULL,
	"duration_minutes" integer NOT NULL,
	"buffer_minutes" integer DEFAULT 0 NOT NULL,
	"colour" text NOT NULL,
	"all_doctors" boolean DEFAULT true NOT NULL,
	"archived_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"updated_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appointment_type_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "appointment_type_name_check" CHECK (char_length("name") between 1 and 60 and "name" = btrim("name")),
	CONSTRAINT "appointment_type_name_key_check" CHECK (char_length("name_key") between 1 and 60),
	CONSTRAINT "appointment_type_duration_check" CHECK ("duration_minutes" between 5 and 240),
	CONSTRAINT "appointment_type_buffer_check" CHECK ("buffer_minutes" between 0 and 60),
	CONSTRAINT "appointment_type_colour_check" CHECK ("colour" in ('teal', 'blue', 'indigo', 'plum', 'rose', 'amber', 'olive', 'slate')),
	CONSTRAINT "appointment_type_updated_at_check" CHECK ("updated_at" >= "created_at")
);
--> statement-breakpoint
CREATE TABLE "appointment_type_doctor" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tenant_id" uuid NOT NULL,
	"type_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appointment_type_doctor_tenant_id_type_id_member_id_key" UNIQUE("tenant_id","type_id","member_id")
);
--> statement-breakpoint
CREATE TABLE "appointment_type_room" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tenant_id" uuid NOT NULL,
	"type_id" uuid NOT NULL,
	"room_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appointment_type_room_tenant_id_type_id_room_id_key" UNIQUE("tenant_id","type_id","room_id")
);
--> statement-breakpoint
CREATE TABLE "room" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tenant_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"name" text NOT NULL,
	"name_key" text NOT NULL,
	"kind" text NOT NULL,
	"position" integer NOT NULL,
	"archived_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"updated_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "room_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "room_name_check" CHECK (char_length("name") between 1 and 60 and "name" = btrim("name")),
	CONSTRAINT "room_name_key_check" CHECK (char_length("name_key") between 1 and 60),
	CONSTRAINT "room_kind_check" CHECK ("kind" in ('room', 'chair', 'device')),
	CONSTRAINT "room_position_check" CHECK ("position" between 0 and 9999),
	CONSTRAINT "room_updated_at_check" CHECK ("updated_at" >= "created_at")
);
--> statement-breakpoint
ALTER TABLE "branch" ADD COLUMN "time_zone" text DEFAULT 'Asia/Damascus' NOT NULL;--> statement-breakpoint
ALTER TABLE "branch" ADD COLUMN "updated_by" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "appointment_type_tenant_id_name_key_active_key" ON "appointment_type" ("tenant_id","name_key") WHERE "archived_at" is null;--> statement-breakpoint
CREATE INDEX "appointment_type_doctor_tenant_id_member_id_idx" ON "appointment_type_doctor" ("tenant_id","member_id");--> statement-breakpoint
CREATE INDEX "appointment_type_room_tenant_id_room_id_idx" ON "appointment_type_room" ("tenant_id","room_id");--> statement-breakpoint
CREATE UNIQUE INDEX "room_tenant_id_branch_id_name_key_active_key" ON "room" ("tenant_id","branch_id","name_key") WHERE "archived_at" is null;--> statement-breakpoint
CREATE INDEX "room_tenant_id_branch_id_position_idx" ON "room" ("tenant_id","branch_id","position");--> statement-breakpoint
ALTER TABLE "appointment_type" ADD CONSTRAINT "appointment_type_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "appointment_type_doctor" ADD CONSTRAINT "appointment_type_doctor_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "appointment_type_doctor" ADD CONSTRAINT "appointment_type_doctor_type_fk" FOREIGN KEY ("tenant_id","type_id") REFERENCES "appointment_type"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "appointment_type_doctor" ADD CONSTRAINT "appointment_type_doctor_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "appointment_type_room" ADD CONSTRAINT "appointment_type_room_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "appointment_type_room" ADD CONSTRAINT "appointment_type_room_type_fk" FOREIGN KEY ("tenant_id","type_id") REFERENCES "appointment_type"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "appointment_type_room" ADD CONSTRAINT "appointment_type_room_room_fk" FOREIGN KEY ("tenant_id","room_id") REFERENCES "room"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "room" ADD CONSTRAINT "room_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "room" ADD CONSTRAINT "room_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "branch" ADD CONSTRAINT "branch_time_zone_check" CHECK (char_length("time_zone") between 1 and 64 and "time_zone" ~ '^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)*$');
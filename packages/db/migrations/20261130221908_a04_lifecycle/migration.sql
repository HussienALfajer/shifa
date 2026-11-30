ALTER TABLE "appointment" ADD COLUMN "cancel_reason" text;--> statement-breakpoint
ALTER TABLE "appointment" ADD COLUMN "cancelled_by" uuid;--> statement-breakpoint
ALTER TABLE "appointment" ADD COLUMN "cancelled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "appointment" ADD COLUMN "confirmed_channel" text;--> statement-breakpoint
CREATE INDEX "appointment_tenant_id_branch_id_starts_at_active_idx" ON "appointment" ("tenant_id","branch_id","starts_at") WHERE "status" <> 'cancelled';--> statement-breakpoint
CREATE INDEX "appointment_tenant_id_type_id_starts_at_active_idx" ON "appointment" ("tenant_id","type_id","starts_at") WHERE "status" <> 'cancelled';--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_cancel_check" CHECK (("status" = 'cancelled') = ("cancel_reason" is not null
          and "cancelled_by" is not null and "cancelled_at" is not null)
        and ("cancel_reason" is null or "cancel_reason" in ('patient_request', 'clinic', 'doctor_leave', 'other')));--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_confirmed_channel_check" CHECK (("status" <> 'confirmed' or "confirmed_channel" is not null)
        and ("confirmed_channel" is null
          or "confirmed_channel" in ('phone', 'whatsapp', 'in_person')));--> statement-breakpoint
ALTER TABLE "appointment_event" DROP CONSTRAINT "appointment_event_kind_check", ADD CONSTRAINT "appointment_event_kind_check" CHECK ("kind" in ('created', 'rescheduled', 'confirmed', 'cancelled', 'moved_chart'));
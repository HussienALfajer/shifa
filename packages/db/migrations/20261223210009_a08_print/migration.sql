CREATE TABLE "branch_branding" (
	"tenant_id" uuid,
	"branch_id" uuid,
	"second_line" text,
	"footer" text,
	CONSTRAINT "branch_branding_pkey" PRIMARY KEY("tenant_id","branch_id"),
	CONSTRAINT "branch_branding_check" CHECK (char_length("second_line") between 1 and 120 and char_length("footer") between 1 and 300)
);
--> statement-breakpoint
CREATE TABLE "clinic_branding" (
	"tenant_id" uuid PRIMARY KEY,
	"printed_name" text NOT NULL,
	"second_line" text,
	"footer" text,
	"show_address" boolean NOT NULL,
	"show_phones" boolean NOT NULL,
	"logo_file_id" uuid,
	"version" integer NOT NULL,
	"updated_by" uuid NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "clinic_branding_check" CHECK (char_length("printed_name") between 1 and 120 and char_length("second_line") between 1 and 120 and char_length("footer") between 1 and 300 and "version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "doctor_print_profile" (
	"tenant_id" uuid,
	"member_id" uuid,
	"title" text NOT NULL,
	"specialty" text NOT NULL,
	"licence_kind" text NOT NULL,
	"licence" text,
	"signature_file_id" uuid,
	"signature_clean" boolean DEFAULT true NOT NULL,
	"stamp_file_id" uuid,
	"stamp_clean" boolean DEFAULT true NOT NULL,
	"default_signing" text NOT NULL,
	"version" integer NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "doctor_print_profile_pkey" PRIMARY KEY("tenant_id","member_id"),
	CONSTRAINT "doctor_print_profile_check" CHECK ("title" in ('dr', 'prof_dr') and char_length("specialty") between 1 and 80 and "licence_kind" in ('licence', 'syndicate') and char_length("licence") between 1 and 40 and "version" >= 1),
	CONSTRAINT "doctor_print_profile_signing_check" CHECK ("default_signing" in ('hand', 'image') and ("default_signing" = 'hand' or "signature_file_id" is not null))
);
--> statement-breakpoint
CREATE TABLE "print_layout" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"kind" text NOT NULL,
	"version" integer NOT NULL,
	"paper" text NOT NULL,
	"header" text NOT NULL,
	"top_mm" integer NOT NULL,
	"bottom_mm" integer NOT NULL,
	"logo" text NOT NULL,
	"text_size" text NOT NULL,
	"file_number" boolean NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "print_layout_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "print_layout_check" CHECK ("kind" in ('prescription', 'report') and "version" >= 1 and "paper" in ('a5', 'a4') and ("kind" <> 'report' or "paper" = 'a4') and "header" in ('system', 'preprinted') and "top_mm" between 20 and 60 and "bottom_mm" between 0 and 40 and "logo" in ('right', 'centre', 'none') and "text_size" in ('normal', 'large'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "print_layout_tenant_id_kind_version_key" ON "print_layout" ("tenant_id","kind","version");--> statement-breakpoint
ALTER TABLE "branch_branding" ADD CONSTRAINT "branch_branding_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "branch_branding" ADD CONSTRAINT "branch_branding_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinic_branding" ADD CONSTRAINT "clinic_branding_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "clinic_branding" ADD CONSTRAINT "clinic_branding_logo_fk" FOREIGN KEY ("tenant_id","logo_file_id") REFERENCES "stored_file"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_print_profile" ADD CONSTRAINT "doctor_print_profile_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "doctor_print_profile" ADD CONSTRAINT "doctor_print_profile_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_print_profile" ADD CONSTRAINT "doctor_print_profile_signature_fk" FOREIGN KEY ("tenant_id","signature_file_id") REFERENCES "stored_file"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_print_profile" ADD CONSTRAINT "doctor_print_profile_stamp_fk" FOREIGN KEY ("tenant_id","stamp_file_id") REFERENCES "stored_file"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "print_layout" ADD CONSTRAINT "print_layout_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "stored_file" DROP CONSTRAINT "stored_file_check", ADD CONSTRAINT "stored_file_check" CHECK ("purpose" in ('attachment', 'expense_photo', 'logo', 'signature', 'stamp') and "mime" in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf') and "size" between 1 and 20971520);--> statement-breakpoint
ALTER TABLE "upload_session" DROP CONSTRAINT "upload_session_check", ADD CONSTRAINT "upload_session_check" CHECK ("purpose" in ('attachment', 'expense_photo', 'logo', 'signature', 'stamp') and "state" in ('open', 'committed', 'cancelled', 'expired') and "declared_mime" in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf') and ("purpose" = 'attachment') = ("patient_id" is not null) and "expires_at" > "created_at");
CREATE TABLE "stored_file" (
	"tenant_id" uuid,
	"id" uuid,
	"purpose" text NOT NULL,
	"created_by" uuid NOT NULL,
	"mime" text NOT NULL,
	"size" integer NOT NULL,
	"sha256" text NOT NULL,
	"pages" integer,
	"width" integer,
	"height" integer,
	"thumbnail" boolean NOT NULL,
	"name_sealed" bytea,
	"key_id" text NOT NULL,
	"wrapped_key" bytea NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"claimed_at" timestamp with time zone,
	CONSTRAINT "stored_file_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "stored_file_check" CHECK ("purpose" in ('attachment', 'expense_photo') and "mime" in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf') and "size" between 1 and 20971520),
	CONSTRAINT "stored_file_shape_check" CHECK (("mime" = 'application/pdf') = ("width" is null) and ("width" is null) = ("height" is null) and ("width" is null) = (not "thumbnail") and ("width" is null or ("width" >= 1 and "height" >= 1)) and ("pages" is null or ("pages" >= 1 and "mime" = 'application/pdf'))),
	CONSTRAINT "stored_file_sealed_check" CHECK ("sha256" ~ '^[0-9a-f]{64}$' and "key_id" ~ '^[a-z0-9][a-z0-9-]{0,31}$' and octet_length("wrapped_key") = 60 and ("name_sealed" is null or octet_length("name_sealed") <= 1200))
);
--> statement-breakpoint
CREATE TABLE "tenant_storage" (
	"tenant_id" uuid PRIMARY KEY,
	"bucket" text NOT NULL,
	"access_key_id" text NOT NULL,
	"key_id" text NOT NULL,
	"provisioned_at" timestamp with time zone NOT NULL,
	CONSTRAINT "tenant_storage_check" CHECK ("bucket" ~ '^[a-z0-9-]{3,63}$' and "access_key_id" ~ '^GK[0-9a-f]{24}$' and "key_id" ~ '^[a-z0-9][a-z0-9-]{0,31}$')
);
--> statement-breakpoint
CREATE TABLE "upload_session" (
	"tenant_id" uuid,
	"id" uuid,
	"purpose" text NOT NULL,
	"patient_id" uuid,
	"created_by" uuid NOT NULL,
	"declared_mime" text NOT NULL,
	"size" integer NOT NULL,
	"sha256" text NOT NULL,
	"received" integer DEFAULT 0 NOT NULL,
	"state" text DEFAULT 'open' NOT NULL,
	"name_sealed" bytea,
	"key_id" text NOT NULL,
	"wrapped_key" bytea NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "upload_session_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "upload_session_check" CHECK ("purpose" in ('attachment', 'expense_photo') and "state" in ('open', 'committed', 'cancelled', 'expired') and "declared_mime" in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf') and ("purpose" = 'attachment') = ("patient_id" is not null) and "expires_at" > "created_at"),
	CONSTRAINT "upload_session_size_check" CHECK ("size" between 1 and 20971520 and "received" between 0 and "size" and ("state" <> 'committed' or "received" = "size")),
	CONSTRAINT "upload_session_sealed_check" CHECK ("sha256" ~ '^[0-9a-f]{64}$' and "key_id" ~ '^[a-z0-9][a-z0-9-]{0,31}$' and octet_length("wrapped_key") = 60 and ("name_sealed" is null or octet_length("name_sealed") <= 1200))
);
--> statement-breakpoint
CREATE INDEX "upload_session_tenant_id_patient_id_created_at_idx" ON "upload_session" ("tenant_id","patient_id","created_at");--> statement-breakpoint
CREATE INDEX "upload_session_tenant_id_created_by_created_at_idx" ON "upload_session" ("tenant_id","created_by","created_at");--> statement-breakpoint
CREATE INDEX "upload_session_tenant_id_expires_at_idx" ON "upload_session" ("tenant_id","expires_at");--> statement-breakpoint
ALTER TABLE "stored_file" ADD CONSTRAINT "stored_file_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "tenant_storage" ADD CONSTRAINT "tenant_storage_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "upload_session" ADD CONSTRAINT "upload_session_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "upload_session" ADD CONSTRAINT "upload_session_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");
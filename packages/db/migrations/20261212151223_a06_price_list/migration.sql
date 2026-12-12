CREATE TABLE "service" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"name_key" text NOT NULL,
	"code" text,
	"currency" text NOT NULL,
	"price_minor" bigint NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"created_by" uuid NOT NULL,
	"updated_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "service_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "service_tenant_id_id_currency_key" UNIQUE("tenant_id","id","currency"),
	CONSTRAINT "service_name_check" CHECK (char_length("name") between 1 and 60 and "name" = btrim("name") and char_length("name_key") between 1 and 60),
	CONSTRAINT "service_code_check" CHECK ("code" is null or (char_length("code") between 1 and 20 and "code" = btrim("code"))),
	CONSTRAINT "service_currency_check" CHECK ("currency" in ('SYP', 'TRY', 'USD')),
	CONSTRAINT "service_price_check" CHECK ("price_minor" >= 0),
	CONSTRAINT "service_version_check" CHECK ("version" >= 0),
	CONSTRAINT "service_updated_at_check" CHECK ("updated_at" >= "created_at")
);
--> statement-breakpoint
CREATE TABLE "service_branch_price" (
	"tenant_id" uuid,
	"service_id" uuid,
	"branch_id" uuid,
	"currency" text NOT NULL,
	"price_minor" bigint NOT NULL,
	CONSTRAINT "service_branch_price_pkey" PRIMARY KEY("tenant_id","service_id","branch_id"),
	CONSTRAINT "service_branch_price_price_check" CHECK ("price_minor" >= 0)
);
--> statement-breakpoint
CREATE TABLE "service_price_event" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"service_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"branch_id" uuid,
	"from_currency" text,
	"from_minor" bigint,
	"to_currency" text,
	"to_minor" bigint,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "service_price_event_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "service_price_event_kind_check" CHECK ("kind" in ('created', 'price', 'branch_price', 'currency', 'deactivated', 'reactivated')),
	CONSTRAINT "service_price_event_amounts_check" CHECK (("from_currency" is null) = ("from_minor" is null) and ("to_currency" is null) = ("to_minor" is null) and ("from_currency" is null or "from_currency" in ('SYP', 'TRY', 'USD')) and ("to_currency" is null or "to_currency" in ('SYP', 'TRY', 'USD'))),
	CONSTRAINT "service_price_event_branch_check" CHECK (("kind" = 'branch_price') = ("branch_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "appointment_type" ADD COLUMN "default_service_id" uuid;--> statement-breakpoint
CREATE INDEX "appointment_type_tenant_id_default_service_id_idx" ON "appointment_type" ("tenant_id","default_service_id");--> statement-breakpoint
CREATE UNIQUE INDEX "service_tenant_id_name_key_active_key" ON "service" ("tenant_id","name_key") WHERE "active";--> statement-breakpoint
CREATE UNIQUE INDEX "service_tenant_id_code_key" ON "service" ("tenant_id",lower("code")) WHERE "code" is not null;--> statement-breakpoint
CREATE INDEX "service_branch_price_tenant_id_branch_id_idx" ON "service_branch_price" ("tenant_id","branch_id");--> statement-breakpoint
CREATE INDEX "service_price_event_tenant_id_service_id_idx" ON "service_price_event" ("tenant_id","service_id");--> statement-breakpoint
ALTER TABLE "appointment_type" ADD CONSTRAINT "appointment_type_default_service_fk" FOREIGN KEY ("tenant_id","default_service_id") REFERENCES "service"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "service" ADD CONSTRAINT "service_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "service_branch_price" ADD CONSTRAINT "service_branch_price_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "service_branch_price" ADD CONSTRAINT "service_branch_price_service_fk" FOREIGN KEY ("tenant_id","service_id","currency") REFERENCES "service"("tenant_id","id","currency");--> statement-breakpoint
ALTER TABLE "service_branch_price" ADD CONSTRAINT "service_branch_price_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "service_price_event" ADD CONSTRAINT "service_price_event_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "service_price_event" ADD CONSTRAINT "service_price_event_service_fk" FOREIGN KEY ("tenant_id","service_id") REFERENCES "service"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "service_price_event" ADD CONSTRAINT "service_price_event_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");
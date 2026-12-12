ALTER TABLE "invoice" ADD COLUMN "discount_pct" numeric DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "invoice_counter" ADD COLUMN "id" uuid DEFAULT uuidv7();--> statement-breakpoint
ALTER TABLE "invoice_counter" DROP CONSTRAINT "invoice_counter_pkey";--> statement-breakpoint
ALTER TABLE "invoice_counter" ADD CONSTRAINT "invoice_counter_pkey" PRIMARY KEY("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice_counter" ADD CONSTRAINT "invoice_counter_tenant_id_year_key" UNIQUE("tenant_id","year");
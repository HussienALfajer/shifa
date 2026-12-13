ALTER TABLE "cash_session_currency" ADD COLUMN "id" uuid DEFAULT uuidv7();--> statement-breakpoint
ALTER TABLE "cash_session_currency" DROP CONSTRAINT "cash_session_currency_pkey";--> statement-breakpoint
ALTER TABLE "cash_session_currency" ADD CONSTRAINT "cash_session_currency_pkey" PRIMARY KEY("tenant_id","id");--> statement-breakpoint
ALTER TABLE "cash_session_currency" ADD CONSTRAINT "cash_session_currency_session_currency_key" UNIQUE("tenant_id","session_id","currency");
DROP INDEX IF EXISTS "income_events_user_date_idx";--> statement-breakpoint
DROP INDEX IF EXISTS "tax_events_user_date_idx";--> statement-breakpoint
DROP TABLE IF EXISTS "income_events" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "tax_events" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "fees_events" CASCADE;--> statement-breakpoint
CREATE TABLE "financial_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"document_id" uuid,
	"extraction_version_id" uuid,
	"jurisdiction" text NOT NULL,
	"category" text NOT NULL,
	"kind" text NOT NULL,
	"event_date" date NOT NULL,
	"tax_year" integer,
	"amount_minor" bigint NOT NULL,
	"currency" text DEFAULT 'ILS' NOT NULL,
	"counterparty" text,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"schema_key" text NOT NULL,
	"schema_version" integer DEFAULT 1 NOT NULL,
	"label_key" text,
	"superseded_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "financial_events" ADD CONSTRAINT "financial_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_events" ADD CONSTRAINT "financial_events_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "financial_events_user_cat_date" ON "financial_events" USING btree ("user_id","category","event_date");--> statement-breakpoint
CREATE INDEX "financial_events_user_year" ON "financial_events" USING btree ("user_id","tax_year","jurisdiction");--> statement-breakpoint
CREATE INDEX "financial_events_doc" ON "financial_events" USING btree ("document_id");

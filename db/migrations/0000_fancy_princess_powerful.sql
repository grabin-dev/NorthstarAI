CREATE TABLE "agent_todos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"ord" integer NOT NULL,
	"text" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"result" jsonb
);
--> statement-breakpoint
CREATE TABLE "agent_vfs" (
	"conversation_id" uuid NOT NULL,
	"path" text NOT NULL,
	"content" text NOT NULL,
	"metadata" jsonb,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agent_vfs_conversation_id_path_pk" PRIMARY KEY("conversation_id","path")
);
--> statement-breakpoint
CREATE TABLE "conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"channel" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"parts" jsonb,
	"tool_calls" jsonb,
	"tokens_in" integer,
	"tokens_out" integer,
	"model" text,
	"trace_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"institution" text NOT NULL,
	"kind" text NOT NULL,
	"display_name" text NOT NULL,
	"account_number_masked" text,
	"currency" text DEFAULT 'ILS' NOT NULL,
	"ownership_share" numeric DEFAULT '1.0' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"display_name" text NOT NULL,
	"purchase_date" date,
	"purchase_amount_minor" bigint,
	"currency" text DEFAULT 'ILS' NOT NULL,
	"current_value_minor" bigint,
	"current_value_as_of" date,
	"ownership_share" numeric DEFAULT '1.0' NOT NULL,
	"metadata" jsonb,
	"notes_md" text
);
--> statement-breakpoint
CREATE TABLE "cash_positions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"as_of_date" date NOT NULL,
	"account_id" uuid NOT NULL,
	"balance_minor" bigint NOT NULL,
	"currency" text NOT NULL,
	"source_doc_id" uuid,
	"extraction_version_id" uuid
);
--> statement-breakpoint
CREATE TABLE "equity_grants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"grant_id_external" text,
	"instrument" text NOT NULL,
	"granted_at" date NOT NULL,
	"shares_total" bigint NOT NULL,
	"vest_schedule_json" jsonb,
	"grant_price_usd_minor" bigint,
	"tax_track" text NOT NULL,
	"trustee_release_date" date,
	"source_doc_id" uuid,
	"extraction_version_id" uuid
);
--> statement-breakpoint
CREATE TABLE "equity_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"grant_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"event_date" date NOT NULL,
	"shares" bigint,
	"price_usd_minor" bigint,
	"fees_usd_minor" bigint DEFAULT 0,
	"tax_withheld_ils_minor" bigint DEFAULT 0,
	"from_account_id" uuid,
	"to_account_id" uuid,
	"source_doc_id" uuid,
	"extraction_version_id" uuid
);
--> statement-breakpoint
CREATE TABLE "fees_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"event_date" date NOT NULL,
	"account_id" uuid,
	"amount_minor" bigint NOT NULL,
	"currency" text DEFAULT 'ILS' NOT NULL,
	"fee_kind" text NOT NULL,
	"rate_if_pct" numeric,
	"source_doc_id" uuid,
	"extraction_version_id" uuid
);
--> statement-breakpoint
CREATE TABLE "goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"household_id" uuid,
	"kind" text NOT NULL,
	"display_name" text NOT NULL,
	"target_amount_minor" bigint,
	"target_currency" text DEFAULT 'ILS' NOT NULL,
	"target_date" date,
	"status" text DEFAULT 'active' NOT NULL,
	"notes_md" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "income_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"event_date" date NOT NULL,
	"kind" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"currency" text DEFAULT 'ILS' NOT NULL,
	"employer" text,
	"source_doc_id" uuid,
	"extraction_version_id" uuid,
	"source_label_he" text,
	"superseded_by" uuid
);
--> statement-breakpoint
CREATE TABLE "liabilities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"lender" text NOT NULL,
	"account_id" uuid,
	"principal_minor_at_origination" bigint NOT NULL,
	"current_balance_minor" bigint NOT NULL,
	"as_of_date" date NOT NULL,
	"origination_date" date NOT NULL,
	"maturity_date" date,
	"monthly_payment_minor" bigint NOT NULL,
	"apr_pct" numeric NOT NULL,
	"linked_asset_id" uuid,
	"source_doc_id" uuid,
	"extraction_version_id" uuid
);
--> statement-breakpoint
CREATE TABLE "market_prices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"symbol" text NOT NULL,
	"as_of" timestamp with time zone NOT NULL,
	"price_minor" bigint NOT NULL,
	"currency" text NOT NULL,
	"source" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tax_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"event_date" date NOT NULL,
	"kind" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"currency" text DEFAULT 'ILS' NOT NULL,
	"ref_income_event_id" uuid,
	"source_doc_id" uuid,
	"extraction_version_id" uuid
);
--> statement-breakpoint
CREATE TABLE "vesting_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"grant_id" uuid NOT NULL,
	"event_date" date NOT NULL,
	"shares_vested" bigint NOT NULL,
	"fmv_usd_minor_at_vest" bigint NOT NULL,
	"fx_ils_at_vest" numeric NOT NULL,
	"source_doc_id" uuid,
	"extraction_version_id" uuid
);
--> statement-breakpoint
CREATE TABLE "dependents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"first_name" text NOT NULL,
	"birth_date" date,
	"has_disability" boolean DEFAULT false NOT NULL,
	"lives_with_user" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "household_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text DEFAULT 'primary' NOT NULL,
	"data_sharing_policy" jsonb,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"invited_by_user_id" uuid,
	"invite_accepted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "households" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"default_currency" text DEFAULT 'ILS' NOT NULL,
	"default_jurisdiction" text DEFAULT 'IL' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "personal_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"full_name_he" text DEFAULT '' NOT NULL,
	"full_name_en" text DEFAULT '' NOT NULL,
	"id_number_encrypted" text,
	"birth_date" date,
	"residency" text DEFAULT 'IL' NOT NULL,
	"marital_status" text DEFAULT 'single' NOT NULL,
	"marriage_date" date,
	"spouse_user_id" uuid,
	"sole_earner" boolean DEFAULT false NOT NULL,
	"new_immigrant_date" date,
	"military_veteran" boolean DEFAULT false NOT NULL,
	"disability_status" text,
	"single_parent" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clerk_user_id" text NOT NULL,
	"email" text NOT NULL,
	"tg_user_id" text,
	"locale" text DEFAULT 'he-IL' NOT NULL,
	"jurisdiction" text DEFAULT 'IL' NOT NULL,
	"role" text DEFAULT 'user' NOT NULL,
	"onboarding_state" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "users_clerk_user_id_unique" UNIQUE("clerk_user_id"),
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_tg_user_id_unique" UNIQUE("tg_user_id")
);
--> statement-breakpoint
CREATE TABLE "document_chunks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"chunk_index" integer NOT NULL,
	"chunk_text" text NOT NULL,
	"metadata" jsonb
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"sha256" text NOT NULL,
	"blob_url" text NOT NULL,
	"thumbnail_blob_url" text,
	"mime" text NOT NULL,
	"original_filename" text NOT NULL,
	"user_filename" text,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ingested_via" text NOT NULL,
	"detected_doc_type" text,
	"detected_year" integer,
	"notes_md" text,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "extraction_backlog" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"document_id" uuid NOT NULL,
	"sha256" text NOT NULL,
	"status" text DEFAULT 'reported' NOT NULL,
	"suggested_form_key" text,
	"classifier_output" jsonb,
	"text_excerpt_redacted" text,
	"user_description" text,
	"priority" text DEFAULT 'normal' NOT NULL,
	"reported_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "extraction_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"extractor_key" text NOT NULL,
	"extractor_version" text NOT NULL,
	"model_used" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"status" text NOT NULL,
	"raw_output_json" jsonb,
	"confidence_score" numeric,
	"superseded_by" uuid
);
--> statement-breakpoint
CREATE TABLE "alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"household_id" uuid,
	"kind" text NOT NULL,
	"severity" text NOT NULL,
	"payload" jsonb,
	"message_he" text NOT NULL,
	"message_en" text NOT NULL,
	"suggested_actions" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"delivered_at" timestamp with time zone,
	"dismissed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "expected_forms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"form_key" text NOT NULL,
	"due_by" date NOT NULL,
	"period" text NOT NULL,
	"status" text DEFAULT 'expected' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_user_id" uuid,
	"actor_role" text NOT NULL,
	"action" text NOT NULL,
	"target_kind" text NOT NULL,
	"target_id" text NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"channel" text,
	"trace_id" text,
	"details" jsonb
);
--> statement-breakpoint
CREATE TABLE "idempotency_cache" (
	"key" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"response_hash" text,
	"cached_response" jsonb,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"payload" jsonb,
	"state" text DEFAULT 'pending' NOT NULL,
	"error" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "usage_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"household_id" uuid,
	"trace_id" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"operation" text NOT NULL,
	"model_used" text,
	"provider" text,
	"tokens_in" integer,
	"tokens_out" integer,
	"cost_usd_milli" bigint,
	"duration_ms" integer,
	"metadata" jsonb
);
--> statement-breakpoint
ALTER TABLE "agent_todos" ADD CONSTRAINT "agent_todos_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_vfs" ADD CONSTRAINT "agent_vfs_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_positions" ADD CONSTRAINT "cash_positions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_positions" ADD CONSTRAINT "cash_positions_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equity_grants" ADD CONSTRAINT "equity_grants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equity_transactions" ADD CONSTRAINT "equity_transactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equity_transactions" ADD CONSTRAINT "equity_transactions_grant_id_equity_grants_id_fk" FOREIGN KEY ("grant_id") REFERENCES "public"."equity_grants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fees_events" ADD CONSTRAINT "fees_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fees_events" ADD CONSTRAINT "fees_events_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "income_events" ADD CONSTRAINT "income_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "liabilities" ADD CONSTRAINT "liabilities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tax_events" ADD CONSTRAINT "tax_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vesting_events" ADD CONSTRAINT "vesting_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vesting_events" ADD CONSTRAINT "vesting_events_grant_id_equity_grants_id_fk" FOREIGN KEY ("grant_id") REFERENCES "public"."equity_grants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dependents" ADD CONSTRAINT "dependents_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "household_members" ADD CONSTRAINT "household_members_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "household_members" ADD CONSTRAINT "household_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_profiles" ADD CONSTRAINT "personal_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_chunks" ADD CONSTRAINT "document_chunks_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_chunks" ADD CONSTRAINT "document_chunks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extraction_backlog" ADD CONSTRAINT "extraction_backlog_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extraction_backlog" ADD CONSTRAINT "extraction_backlog_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extraction_versions" ADD CONSTRAINT "extraction_versions_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expected_forms" ADD CONSTRAINT "expected_forms_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "income_events_user_date_idx" ON "income_events" USING btree ("user_id","event_date");--> statement-breakpoint
CREATE UNIQUE INDEX "market_prices_symbol_as_of_idx" ON "market_prices" USING btree ("symbol","as_of");--> statement-breakpoint
CREATE INDEX "tax_events_user_date_idx" ON "tax_events" USING btree ("user_id","event_date");--> statement-breakpoint
CREATE INDEX "document_chunks_document_idx" ON "document_chunks" USING btree ("document_id");--> statement-breakpoint
CREATE UNIQUE INDEX "documents_user_sha256_idx" ON "documents" USING btree ("user_id","sha256");--> statement-breakpoint
CREATE INDEX "documents_user_uploaded_idx" ON "documents" USING btree ("user_id","uploaded_at");--> statement-breakpoint
CREATE INDEX "alerts_user_severity_idx" ON "alerts" USING btree ("user_id","severity");
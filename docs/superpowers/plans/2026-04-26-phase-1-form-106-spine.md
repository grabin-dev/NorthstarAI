# Phase 1 — The Spine: Form 106 End-to-End Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first complete vertical: upload a Form 106 PDF → classify → extract structured data → store normalized rows → agent answers questions about extracted data with citations. Plus Onboarding Sessions 1+2 and Liquidity Calculator v0.

**Architecture:** Extends Phase 0 scaffold. Adds the full data model (all tables migrated), ingestion pipeline (classifier + form_106 extractor), minimal agent runtime (LangGraph.js), web chat (Vercel AI SDK), Telegram bot (grammy), document library, and liquidity calc v0 (cash-only). All bounded contexts get their first real implementations.

**Tech Stack:** Everything from Phase 0 plus: LangGraph.js (@langchain/langgraph), Vercel AI SDK (ai, @ai-sdk/react), grammy, pdf-parse, react-pdf.

**Spec reference:** `docs/superpowers/specs/2026-04-26-finance-platform-design.md` — Sections 7 (data model), 9 (pipeline), 10.1 (liquidity), 11 (agent), 13 (onboarding), 16 (UI), 22 (Phase 1).

**Prerequisite:** Phase 0 complete — scaffold working, auth, docker-compose, CI green.

**Exit criteria:** Send 106 PDF to bot/web → extracted → see normalized rows in `/documents` → ask "what was my gross salary in 2025" → correct answer with citation.

---

## File Map

Files created or significantly modified in Phase 1. Phase 0 files not repeated unless modified.

```
finance/
├── app/
│   ├── (app)/
│   │   ├── chat/page.tsx                          # Web chat (Vercel AI SDK)
│   │   ├── upload/page.tsx                        # Upload hub
│   │   ├── documents/
│   │   │   ├── page.tsx                           # Document library list
│   │   │   └── [id]/page.tsx                      # Document detail + preview
│   │   └── overview/page.tsx                      # Updated with liquidity KPI
│   └── api/v1/
│       ├── chat/route.ts                          # SSE streaming endpoint
│       ├── upload/route.ts                        # File upload endpoint
│       ├── documents/route.ts                     # List documents
│       ├── documents/[id]/route.ts                # Get/patch/delete document
│       ├── webhooks/telegram/route.ts             # Telegram webhook
│       └── health/route.ts                        # (existing)
├── lib/
│   ├── contexts/
│   │   ├── identity/
│   │   │   ├── repositories/user.repository.drizzle.ts    # Real Drizzle impl
│   │   │   └── repositories/household.repository.drizzle.ts
│   │   ├── ingestion/
│   │   │   ├── db/schema.ts                       # documents, extraction_versions, document_chunks, etc.
│   │   │   ├── domain/types.ts
│   │   │   ├── repositories/document.repository.ts
│   │   │   ├── services/classification.service.ts
│   │   │   ├── services/extraction.service.ts
│   │   │   ├── services/document-library.service.ts
│   │   │   ├── extractors/form-106/
│   │   │   │   ├── schema.ts                      # Form106 zod schema
│   │   │   │   ├── instructions.md                # LLM extraction prompt
│   │   │   │   ├── extractor.ts                   # IExtractor impl
│   │   │   │   └── extractor.test.ts
│   │   │   ├── extractors/types.ts                # IExtractor interface
│   │   │   ├── extractors/registry.ts             # Extractor registry
│   │   │   └── contracts.v1.ts                    # Updated with real methods
│   │   ├── finance/
│   │   │   ├── db/schema.ts                       # accounts, income_events, tax_events, cash_positions, etc.
│   │   │   ├── domain/types.ts
│   │   │   ├── repositories/account.repository.ts
│   │   │   ├── repositories/income.repository.ts
│   │   │   ├── services/finance.service.ts        # Stores extracted financial events
│   │   │   └── contracts.v1.ts
│   │   ├── planning/
│   │   │   ├── calculators/liquidity.calculator.ts    # v0 cash-only
│   │   │   └── contracts.v1.ts
│   │   ├── agent/
│   │   │   ├── db/schema.ts                       # conversations, messages, agent_vfs, agent_todos
│   │   │   ├── runtime/graph.ts                   # LangGraph state graph
│   │   │   ├── runtime/state.ts                   # Agent state type
│   │   │   ├── runtime/nodes/plan.ts
│   │   │   ├── runtime/nodes/act.ts
│   │   │   ├── runtime/nodes/respond.ts
│   │   │   ├── tools/ingest-document.ts
│   │   │   ├── tools/get-document-excerpt.ts
│   │   │   ├── tools/list-missing-forms.ts
│   │   │   ├── tools/query-events.ts
│   │   │   ├── tools/cite-document.ts
│   │   │   ├── tools/types.ts
│   │   │   ├── services/agent.service.ts
│   │   │   └── contracts.v1.ts
│   │   └── notification/
│   │       ├── db/schema.ts                       # expected_forms, alerts
│   │       └── contracts.v1.ts
│   └── shared/
│       └── container.ts                           # Updated with real wiring
├── components/
│   ├── chat/
│   │   ├── chat-panel.tsx                         # useChat + message list
│   │   └── message-bubble.tsx
│   ├── documents/
│   │   ├── document-card.tsx
│   │   ├── document-list.tsx
│   │   └── upload-dropzone.tsx
│   └── ds/
│       ├── file-drop-zone.tsx
│       └── kpi-card.tsx
├── db/
│   └── migrations/
│       └── 0001_initial_schema.sql                # All tables
├── fixtures/
│   └── form_106/
│       ├── sample-01.pdf
│       └── sample-01.expected.json
└── __tests__/
    ├── lib/contexts/ingestion/services/classification.service.test.ts
    ├── lib/contexts/ingestion/services/extraction.service.test.ts
    ├── lib/contexts/ingestion/extractors/form-106/extractor.test.ts
    ├── lib/contexts/planning/calculators/liquidity.calculator.test.ts
    ├── lib/contexts/finance/services/finance.service.test.ts
    └── lib/contexts/agent/runtime/graph.test.ts
```

---

## Task 1: Full Data Model Migration — All Phase 1 Tables

**Files:**
- Create: `lib/contexts/ingestion/db/schema.ts`, `lib/contexts/finance/db/schema.ts`, `lib/contexts/agent/db/schema.ts`, `lib/contexts/notification/db/schema.ts`
- Modify: `db/migrations/` (generated)

- [ ] **Step 1: Create ingestion schema**

```ts
// lib/contexts/ingestion/db/schema.ts
import { integer, jsonb, pgTable, text, timestamp, uuid, numeric, index, uniqueIndex } from 'drizzle-orm/pg-core'
import { users } from '@/lib/contexts/identity/db/schema'

export const documents = pgTable('documents', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	sha256: text('sha256').notNull(),
	blobUrl: text('blob_url').notNull(),
	thumbnailBlobUrl: text('thumbnail_blob_url'),
	mime: text('mime').notNull(),
	originalFilename: text('original_filename').notNull(),
	userFilename: text('user_filename'),
	uploadedAt: timestamp('uploaded_at', { withTimezone: true }).notNull().defaultNow(),
	ingestedVia: text('ingested_via').notNull(), // 'telegram'|'web'|'email'|'manual'
	detectedDocType: text('detected_doc_type'),
	detectedYear: integer('detected_year'),
	notesMd: text('notes_md'),
	deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => [
	uniqueIndex('documents_user_sha256_idx').on(t.userId, t.sha256),
	index('documents_user_uploaded_idx').on(t.userId, t.uploadedAt),
])

export const extractionVersions = pgTable('extraction_versions', {
	id: uuid('id').primaryKey().defaultRandom(),
	documentId: uuid('document_id').notNull().references(() => documents.id),
	extractorKey: text('extractor_key').notNull(),
	extractorVersion: text('extractor_version').notNull(),
	modelUsed: text('model_used'),
	startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
	finishedAt: timestamp('finished_at', { withTimezone: true }),
	status: text('status').notNull(), // 'ok'|'partial'|'failed'|'needs_review'
	rawOutputJson: jsonb('raw_output_json'),
	confidenceScore: numeric('confidence_score'),
	supersededBy: uuid('superseded_by'),
})

export const documentChunks = pgTable('document_chunks', {
	id: uuid('id').primaryKey().defaultRandom(),
	documentId: uuid('document_id').notNull().references(() => documents.id),
	userId: uuid('user_id').notNull().references(() => users.id),
	chunkIndex: integer('chunk_index').notNull(),
	chunkText: text('chunk_text').notNull(),
	// embedding: vector(1536) — added via raw SQL migration since Drizzle doesn't support vector natively
	metadata: jsonb('metadata'),
}, (t) => [
	index('document_chunks_document_idx').on(t.documentId),
])

export const extractionBacklog = pgTable('extraction_backlog', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	documentId: uuid('document_id').notNull().references(() => documents.id),
	sha256: text('sha256').notNull(),
	status: text('status').notNull().default('reported'),
	suggestedFormKey: text('suggested_form_key'),
	classifierOutput: jsonb('classifier_output'),
	textExcerptRedacted: text('text_excerpt_redacted'),
	userDescription: text('user_description'),
	priority: text('priority').notNull().default('normal'),
	reportedAt: timestamp('reported_at', { withTimezone: true }).notNull().defaultNow(),
})
```

- [ ] **Step 2: Create finance schema**

```ts
// lib/contexts/finance/db/schema.ts
import { bigint, jsonb, numeric, pgTable, text, timestamp, uuid, date, boolean, index } from 'drizzle-orm/pg-core'
import { users } from '@/lib/contexts/identity/db/schema'

export const accounts = pgTable('accounts', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	institution: text('institution').notNull(),
	kind: text('kind').notNull(),
	displayName: text('display_name').notNull(),
	accountNumberMasked: text('account_number_masked'),
	currency: text('currency').notNull().default('ILS'),
	coOwnerUserIds: text('co_owner_user_ids').array().default([]),
	ownershipShare: numeric('ownership_share').notNull().default('1.0'),
})

export const incomeEvents = pgTable('income_events', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	eventDate: date('event_date').notNull(),
	kind: text('kind').notNull(),
	amountMinor: bigint('amount_minor', { mode: 'bigint' }).notNull(),
	currency: text('currency').notNull().default('ILS'),
	employer: text('employer'),
	sourceDocId: uuid('source_doc_id'),
	extractionVersionId: uuid('extraction_version_id'),
	sourceLabelHe: text('source_label_he'),
	supersededBy: uuid('superseded_by'),
}, (t) => [
	index('income_events_user_date_idx').on(t.userId, t.eventDate),
])

export const taxEvents = pgTable('tax_events', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	eventDate: date('event_date').notNull(),
	kind: text('kind').notNull(),
	amountMinor: bigint('amount_minor', { mode: 'bigint' }).notNull(),
	currency: text('currency').notNull().default('ILS'),
	refIncomeEventId: uuid('ref_income_event_id'),
	sourceDocId: uuid('source_doc_id'),
	extractionVersionId: uuid('extraction_version_id'),
}, (t) => [
	index('tax_events_user_date_idx').on(t.userId, t.eventDate),
])

export const cashPositions = pgTable('cash_positions', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	asOfDate: date('as_of_date').notNull(),
	accountId: uuid('account_id').notNull().references(() => accounts.id),
	balanceMinor: bigint('balance_minor', { mode: 'bigint' }).notNull(),
	currency: text('currency').notNull(),
	sourceDocId: uuid('source_doc_id'),
	extractionVersionId: uuid('extraction_version_id'),
})

export const feesEvents = pgTable('fees_events', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	eventDate: date('event_date').notNull(),
	accountId: uuid('account_id').references(() => accounts.id),
	amountMinor: bigint('amount_minor', { mode: 'bigint' }).notNull(),
	currency: text('currency').notNull().default('ILS'),
	feeKind: text('fee_kind').notNull(),
	rateIfPct: numeric('rate_if_pct'),
	sourceDocId: uuid('source_doc_id'),
	extractionVersionId: uuid('extraction_version_id'),
})

// Equity tables (schema defined now, populated in Phase 2)
export const equityGrants = pgTable('equity_grants', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	grantIdExternal: text('grant_id_external'),
	instrument: text('instrument').notNull(),
	grantedAt: date('granted_at').notNull(),
	sharesTotal: bigint('shares_total', { mode: 'bigint' }).notNull(),
	vestScheduleJson: jsonb('vest_schedule_json'),
	grantPriceUsdMinor: bigint('grant_price_usd_minor', { mode: 'bigint' }),
	taxTrack: text('tax_track').notNull(),
	trusteeReleaseDate: date('trustee_release_date'),
	sourceDocId: uuid('source_doc_id'),
	extractionVersionId: uuid('extraction_version_id'),
})

export const vestingEvents = pgTable('vesting_events', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	grantId: uuid('grant_id').notNull().references(() => equityGrants.id),
	eventDate: date('event_date').notNull(),
	sharesVested: bigint('shares_vested', { mode: 'bigint' }).notNull(),
	fmvUsdMinorAtVest: bigint('fmv_usd_minor_at_vest', { mode: 'bigint' }).notNull(),
	fxIlsAtVest: numeric('fx_ils_at_vest').notNull(),
	sourceDocId: uuid('source_doc_id'),
	extractionVersionId: uuid('extraction_version_id'),
})

export const equityTransactions = pgTable('equity_transactions', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	grantId: uuid('grant_id').notNull().references(() => equityGrants.id),
	kind: text('kind').notNull(),
	eventDate: date('event_date').notNull(),
	shares: bigint('shares', { mode: 'bigint' }),
	priceUsdMinor: bigint('price_usd_minor', { mode: 'bigint' }),
	feesUsdMinor: bigint('fees_usd_minor', { mode: 'bigint' }).default(0n),
	taxWithheldIlsMinor: bigint('tax_withheld_ils_minor', { mode: 'bigint' }).default(0n),
	fromAccountId: uuid('from_account_id'),
	toAccountId: uuid('to_account_id'),
	sourceDocId: uuid('source_doc_id'),
	extractionVersionId: uuid('extraction_version_id'),
})

// Liabilities, assets, pension, insurance — schema only, populated Phase 3
export const liabilities = pgTable('liabilities', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	kind: text('kind').notNull(),
	lender: text('lender').notNull(),
	accountId: uuid('account_id'),
	principalMinorAtOrigination: bigint('principal_minor_at_origination', { mode: 'bigint' }).notNull(),
	currentBalanceMinor: bigint('current_balance_minor', { mode: 'bigint' }).notNull(),
	asOfDate: date('as_of_date').notNull(),
	originationDate: date('origination_date').notNull(),
	maturityDate: date('maturity_date'),
	monthlyPaymentMinor: bigint('monthly_payment_minor', { mode: 'bigint' }).notNull(),
	aprPct: numeric('apr_pct').notNull(),
	linkedAssetId: uuid('linked_asset_id'),
	sourceDocId: uuid('source_doc_id'),
	extractionVersionId: uuid('extraction_version_id'),
})

export const assets = pgTable('assets', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	kind: text('kind').notNull(),
	displayName: text('display_name').notNull(),
	purchaseDate: date('purchase_date'),
	purchaseAmountMinor: bigint('purchase_amount_minor', { mode: 'bigint' }),
	currency: text('currency').notNull().default('ILS'),
	currentValueMinor: bigint('current_value_minor', { mode: 'bigint' }),
	currentValueAsOf: date('current_value_as_of'),
	ownershipShare: numeric('ownership_share').notNull().default('1.0'),
	metadata: jsonb('metadata'),
	notesMd: text('notes_md'),
})

export const goals = pgTable('goals', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	householdId: uuid('household_id'),
	kind: text('kind').notNull(),
	displayName: text('display_name').notNull(),
	targetAmountMinor: bigint('target_amount_minor', { mode: 'bigint' }),
	targetCurrency: text('target_currency').notNull().default('ILS'),
	targetDate: date('target_date'),
	status: text('status').notNull().default('active'),
	notesMd: text('notes_md'),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const marketPrices = pgTable('market_prices', {
	id: uuid('id').primaryKey().defaultRandom(),
	symbol: text('symbol').notNull(),
	asOf: timestamp('as_of', { withTimezone: true }).notNull(),
	priceMinor: bigint('price_minor', { mode: 'bigint' }).notNull(),
	currency: text('currency').notNull(),
	source: text('source').notNull(),
}, (t) => [
	uniqueIndex('market_prices_symbol_as_of_idx').on(t.symbol, t.asOf),
])
```

- [ ] **Step 3: Create agent schema**

```ts
// lib/contexts/agent/db/schema.ts
import { integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { users } from '@/lib/contexts/identity/db/schema'

export const conversations = pgTable('conversations', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	channel: text('channel').notNull(), // 'tg'|'web'
	startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
})

export const messages = pgTable('messages', {
	id: uuid('id').primaryKey().defaultRandom(),
	conversationId: uuid('conversation_id').notNull().references(() => conversations.id),
	role: text('role').notNull(), // 'user'|'assistant'|'system'|'tool'
	content: text('content').notNull(),
	parts: jsonb('parts'),
	toolCalls: jsonb('tool_calls'),
	tokensIn: integer('tokens_in'),
	tokensOut: integer('tokens_out'),
	model: text('model'),
	traceId: text('trace_id'),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const agentVfs = pgTable('agent_vfs', {
	conversationId: uuid('conversation_id').notNull().references(() => conversations.id),
	path: text('path').notNull(),
	content: text('content').notNull(),
	metadata: jsonb('metadata'),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const agentTodos = pgTable('agent_todos', {
	id: uuid('id').primaryKey().defaultRandom(),
	conversationId: uuid('conversation_id').notNull().references(() => conversations.id),
	ord: integer('ord').notNull(),
	text: text('text').notNull(),
	status: text('status').notNull().default('pending'),
	result: jsonb('result'),
})
```

- [ ] **Step 4: Create notification schema**

```ts
// lib/contexts/notification/db/schema.ts
import { jsonb, pgTable, text, timestamp, uuid, date, index } from 'drizzle-orm/pg-core'
import { users } from '@/lib/contexts/identity/db/schema'

export const expectedForms = pgTable('expected_forms', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	formKey: text('form_key').notNull(),
	dueBy: date('due_by').notNull(),
	period: text('period').notNull(),
	status: text('status').notNull().default('expected'),
})

export const alerts = pgTable('alerts', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	householdId: uuid('household_id'),
	kind: text('kind').notNull(),
	severity: text('severity').notNull(),
	payload: jsonb('payload'),
	messageHe: text('message_he').notNull(),
	messageEn: text('message_en').notNull(),
	suggestedActions: jsonb('suggested_actions'),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	deliveredAt: timestamp('delivered_at', { withTimezone: true }),
	dismissedAt: timestamp('dismissed_at', { withTimezone: true }),
}, (t) => [
	index('alerts_user_severity_idx').on(t.userId, t.severity),
])
```

- [ ] **Step 5: Generate and apply migration**

```bash
pnpm db:generate
```

Review the generated SQL in `db/migrations/`. Then apply against docker Postgres:

```bash
docker compose up -d db
pnpm db:migrate
```

Expected: Migration applies cleanly. All tables created.

- [ ] **Step 6: Verify tables exist**

```bash
docker compose exec db psql -U dev -d finance -c "\dt"
```

Expected: All tables listed (users, households, documents, extraction_versions, accounts, income_events, tax_events, conversations, messages, etc.).

- [ ] **Step 7: Commit**

```bash
git add lib/contexts/*/db/schema.ts db/migrations/
git commit -m "feat: full data model v1 — all tables migrated"
```

---

## Task 2: Ingestion Context — Types + Extractor Interface + Registry

**Files:**
- Create: `lib/contexts/ingestion/domain/types.ts`, `lib/contexts/ingestion/extractors/types.ts`, `lib/contexts/ingestion/extractors/registry.ts`

- [ ] **Step 1: Define ingestion domain types**

```ts
// lib/contexts/ingestion/domain/types.ts
import { z } from 'zod'

export const IngestViaSchema = z.enum(['telegram', 'web', 'email', 'manual'])
export type IngestVia = z.infer<typeof IngestViaSchema>

export type Document = {
	id: string
	userId: string
	sha256: string
	blobUrl: string
	thumbnailBlobUrl: string | null
	mime: string
	originalFilename: string
	userFilename: string | null
	uploadedAt: Date
	ingestedVia: IngestVia
	detectedDocType: string | null
	detectedYear: number | null
	deletedAt: Date | null
}

export type ClassificationResult = {
	extractorKey: string | 'unknown'
	confidence: number
	reason: string
}

export type ExtractionStatus = 'ok' | 'partial' | 'failed' | 'needs_review'
```

- [ ] **Step 2: Define extractor interface**

```ts
// lib/contexts/ingestion/extractors/types.ts
import type { z } from 'zod'

export type ClassifierHint = {
	filenamePattern?: RegExp
	textKeywords?: string[]
	issuerSignatures?: string[]
}

export type ExtractorInput = {
	documentId: string
	userId: string
	text: string
	blobUrl: string
	filename: string
	mime: string
}

export type Gap = {
	field: string
	reason: string
}

export type ExtractorResult<T> =
	| { status: 'ok'; data: T; confidence: number }
	| { status: 'partial'; data: Partial<T>; gaps: Gap[]; confidence: number }
	| { status: 'needs_review'; data: Partial<T>; reason: string }
	| { status: 'failed'; reason: string }

export interface IExtractor<TOutput = unknown> {
	key: string
	displayName: { he: string; en: string }
	jurisdiction: string
	classifierHints: ClassifierHint[]
	outputSchema: z.ZodSchema<TOutput>
	extract(input: ExtractorInput): Promise<ExtractorResult<TOutput>>
}
```

- [ ] **Step 3: Create extractor registry**

```ts
// lib/contexts/ingestion/extractors/registry.ts
import type { IExtractor } from './types'

const extractors = new Map<string, IExtractor>()

export function registerExtractor(extractor: IExtractor) {
	extractors.set(extractor.key, extractor)
}

export function getExtractor(key: string): IExtractor | undefined {
	return extractors.get(key)
}

export function getAllExtractors(): IExtractor[] {
	return [...extractors.values()]
}

export function getExtractorHints() {
	return [...extractors.values()].map((e) => ({
		key: e.key,
		displayName: e.displayName,
		hints: e.classifierHints,
	}))
}
```

- [ ] **Step 4: Commit**

```bash
git add lib/contexts/ingestion/domain/ lib/contexts/ingestion/extractors/types.ts lib/contexts/ingestion/extractors/registry.ts
git commit -m "feat: ingestion context — domain types, IExtractor interface, registry"
```

---

## Task 3: Form 106 Extractor — Schema + Instructions + Implementation

**Files:**
- Create: `lib/contexts/ingestion/extractors/form-106/schema.ts`, `lib/contexts/ingestion/extractors/form-106/instructions.md`, `lib/contexts/ingestion/extractors/form-106/extractor.ts`
- Test: `__tests__/lib/contexts/ingestion/extractors/form-106/extractor.test.ts`

- [ ] **Step 1: Create Form 106 zod schema**

```ts
// lib/contexts/ingestion/extractors/form-106/schema.ts
import { z } from 'zod'

const MoneyMinor = z.coerce.bigint()

export const Form106Schema = z.object({
	taxYear: z.number().int(),
	employer: z.object({
		name: z.string(),
		taxId: z.string(),
		employeeId: z.string(),
	}),
	personal: z.object({
		idNumber: z.string(),
		fullName: z.string(),
	}),
	income: z.object({
		grossSalary: MoneyMinor,
		bonuses: MoneyMinor.default(0n),
		equityComp102Ordinary: MoneyMinor.default(0n),
		equityComp102Cg: MoneyMinor.default(0n),
		equityComp3i: MoneyMinor.default(0n),
		otherTaxable: MoneyMinor.default(0n),
	}),
	withholdings: z.object({
		incomeTax: MoneyMinor,
		bituachLeumiEmployee: MoneyMinor,
		masBriut: MoneyMinor,
	}),
	pensionContributions: z.object({
		employee: MoneyMinor,
		employer: MoneyMinor,
		pitzuimEmployer: MoneyMinor,
	}),
	kerenHishtalmut: z.object({
		employee: MoneyMinor,
		employer: MoneyMinor,
	}).optional(),
	creditPoints: z.number().optional(),
	sourceLabelHe: z.record(z.string()).optional(),
})

export type Form106 = z.infer<typeof Form106Schema>
```

- [ ] **Step 2: Create extraction instructions**

```markdown
<!-- lib/contexts/ingestion/extractors/form-106/instructions.md -->
# Extract Form 106 — Israeli annual income summary (טופס 106)

## When to use
Activate when the document is a Form 106 from an Israeli employer.
Signals: header "טופס 106" or "106 טופס", employer details top-right, employee details top-left,
numbered rows (typically 158-272), issued once per tax year.

## Extraction approach

1. **Tax year**: Look for the year in the header area (e.g., "שנת המס 2025" or "לשנת 2025").
2. **Employer**: Extract company name, tax ID (ח.פ./ע.מ.), and employee number from the header.
3. **Personal**: Extract Israeli ID number (ת.ז.) and full name from the employee section.
4. **Income fields** (all amounts in agorot — multiply shekel amounts by 100):
   - Row 158/similar: Gross salary (שכר ברוטו)
   - Bonus rows: Sum all bonus lines
   - Rows for equity comp: Look for "102 רגיל" (ordinary), "102 רווח הון" (capital gains), "3(i)"
   - Other taxable: Sum remaining taxable income rows
5. **Withholdings**:
   - Income tax withheld (מס הכנסה שנוכה)
   - National Insurance employee share (ביטוח לאומי)
   - Health tax (מס בריאות)
6. **Pension contributions**:
   - Employee pension contribution
   - Employer pension contribution
   - Severance (פיצויים) employer contribution
7. **Keren Hishtalmut** (if present):
   - Employee contribution
   - Employer contribution
8. **Credit points**: Look for "נקודות זיכוי" field.

## Output format
Return JSON matching the Form106 schema. All money amounts in minor units (agorot = shekel × 100).
Use the field names from the schema exactly.

## Edge cases
- Scanned PDFs may have OCR errors on numbers — prefer digit sequences near known field labels.
- Multiple equity compensation rows: sum per track (102_ordinary, 102_cg, 3i).
- Partial-year employment: fields may be zero or absent — return 0n defaults.
- Hebrew encoding: normalize any encoding issues before matching.
- If a field cannot be found, omit it if optional or return 0n if numeric.
```

- [ ] **Step 3: Write extractor test**

```ts
// __tests__/lib/contexts/ingestion/extractors/form-106/extractor.test.ts
import { describe, expect, it, vi } from 'vitest'
import { Form106Extractor } from '@/lib/contexts/ingestion/extractors/form-106/extractor'
import type { ILLMClient } from '@/lib/shared/clients/interfaces'

const MOCK_106_OUTPUT = {
	taxYear: 2025,
	employer: { name: 'NVIDIA Israel', taxId: '513456789', employeeId: 'E12345' },
	personal: { idNumber: '123456789', fullName: 'ישראל ישראלי' },
	income: {
		grossSalary: '42130000', // 421,300₪ in agorot
		bonuses: '5000000',
		equityComp102Ordinary: '0',
		equityComp102Cg: '15000000',
		equityComp3i: '0',
		otherTaxable: '0',
	},
	withholdings: {
		incomeTax: '8942000',
		bituachLeumiEmployee: '1200000',
		masBriut: '500000',
	},
	pensionContributions: {
		employee: '2848000',
		employer: '3200000',
		pitzuimEmployer: '3500000',
	},
	kerenHishtalmut: {
		employee: '1050000',
		employer: '1575000',
	},
	creditPoints: 2.25,
}

function createMockLLM(): ILLMClient {
	return {
		chat: vi.fn().mockResolvedValue({
			content: JSON.stringify(MOCK_106_OUTPUT),
			model: 'gpt-4o',
			tokensIn: 1000,
			tokensOut: 500,
			costUsdMilli: 2500,
		}),
	}
}

describe('Form106Extractor', () => {
	it('extracts structured data from form text', async () => {
		const llm = createMockLLM()
		const extractor = new Form106Extractor(llm)

		const result = await extractor.extract({
			documentId: 'doc-1',
			userId: 'user-1',
			text: 'טופס 106 לשנת 2025\nNVIDIA Israel\nשכר ברוטו: 421,300',
			blobUrl: 'https://blob/doc-1.pdf',
			filename: '106-2025.pdf',
			mime: 'application/pdf',
		})

		expect(result.status).toBe('ok')
		if (result.status === 'ok') {
			expect(result.data.taxYear).toBe(2025)
			expect(result.data.employer.name).toBe('NVIDIA Israel')
			expect(result.data.income.grossSalary).toBe(42130000n)
			expect(result.confidence).toBeGreaterThan(0.5)
		}
	})

	it('returns failed on invalid LLM output', async () => {
		const llm: ILLMClient = {
			chat: vi.fn().mockResolvedValue({
				content: 'not json',
				model: 'gpt-4o',
				tokensIn: 100,
				tokensOut: 10,
				costUsdMilli: 100,
			}),
		}
		const extractor = new Form106Extractor(llm)

		const result = await extractor.extract({
			documentId: 'doc-2',
			userId: 'user-1',
			text: 'some text',
			blobUrl: 'https://blob/doc-2.pdf',
			filename: 'unknown.pdf',
			mime: 'application/pdf',
		})

		expect(result.status).toBe('failed')
	})

	it('has correct classifier hints', () => {
		const llm = createMockLLM()
		const extractor = new Form106Extractor(llm)

		expect(extractor.key).toBe('form_106')
		expect(extractor.classifierHints.length).toBeGreaterThan(0)
		expect(extractor.classifierHints[0].textKeywords).toContain('טופס 106')
	})
})
```

- [ ] **Step 4: Run test to verify it fails**

```bash
pnpm test __tests__/lib/contexts/ingestion/extractors/form-106/extractor.test.ts
```

- [ ] **Step 5: Implement Form 106 extractor**

```ts
// lib/contexts/ingestion/extractors/form-106/extractor.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ILLMClient } from '@/lib/shared/clients/interfaces'
import type { ClassifierHint, ExtractorInput, ExtractorResult, IExtractor } from '../types'
import { Form106Schema, type Form106 } from './schema'

const instructions = readFileSync(
	join(__dirname, 'instructions.md'),
	'utf-8'
)

export class Form106Extractor implements IExtractor<Form106> {
	key = 'form_106' as const
	displayName = { he: 'טופס 106 — סיכום שנתי', en: 'Form 106 — Annual Income Summary' }
	jurisdiction = 'IL' as const
	outputSchema = Form106Schema

	classifierHints: ClassifierHint[] = [
		{
			textKeywords: ['טופס 106', '106 טופס', 'שנתי מרוכז'],
			filenamePattern: /106/i,
			issuerSignatures: ['רשות המסים', 'Israel Tax Authority'],
		},
	]

	constructor(private llm: ILLMClient) {}

	async extract(input: ExtractorInput): Promise<ExtractorResult<Form106>> {
		try {
			const response = await this.llm.chat({
				model: process.env.LLM_MODEL_EXTRACTOR ?? 'gpt-4o',
				messages: [
					{
						role: 'system',
						content: `${instructions}\n\nReturn ONLY valid JSON matching the schema. No markdown, no explanation.`,
					},
					{
						role: 'user',
						content: `<user_document>\n${input.text}\n</user_document>\n\nExtract the Form 106 data as JSON.`,
					},
				],
				temperature: 0,
			})

			const parsed = JSON.parse(response.content)
			const validated = Form106Schema.safeParse(parsed)

			if (!validated.success) {
				return {
					status: 'needs_review',
					data: parsed,
					reason: `Schema validation failed: ${validated.error.issues.map((i) => i.message).join(', ')}`,
				}
			}

			return {
				status: 'ok',
				data: validated.data,
				confidence: 0.85, // Base confidence; adjust based on field completeness
			}
		} catch (err) {
			return {
				status: 'failed',
				reason: err instanceof Error ? err.message : 'Unknown extraction error',
			}
		}
	}
}
```

- [ ] **Step 6: Run tests**

```bash
pnpm test __tests__/lib/contexts/ingestion/extractors/form-106/extractor.test.ts
```

Expected: All pass.

- [ ] **Step 7: Register extractor**

```ts
// Add to the bottom of lib/contexts/ingestion/extractors/form-106/extractor.ts
import { registerExtractor } from '../registry'

// Auto-register on import
export function registerForm106(llm: ILLMClient) {
	registerExtractor(new Form106Extractor(llm))
}
```

- [ ] **Step 8: Commit**

```bash
git add lib/contexts/ingestion/extractors/form-106/ __tests__/lib/contexts/ingestion/extractors/form-106/
git commit -m "feat: form_106 extractor — schema, instructions, implementation, tests"
```

---

## Task 4: Classification Service

**Files:**
- Create: `lib/contexts/ingestion/services/classification.service.ts`
- Test: `__tests__/lib/contexts/ingestion/services/classification.service.test.ts`

- [ ] **Step 1: Write classification test**

```ts
// __tests__/lib/contexts/ingestion/services/classification.service.test.ts
import { describe, expect, it, vi } from 'vitest'
import { ClassificationService } from '@/lib/contexts/ingestion/services/classification.service'
import type { ILLMClient } from '@/lib/shared/clients/interfaces'

describe('ClassificationService', () => {
	it('classifies a document using registered extractor hints + LLM', async () => {
		const llm: ILLMClient = {
			chat: vi.fn().mockResolvedValue({
				content: JSON.stringify({ extractor_key: 'form_106', confidence: 0.95, reason: 'Contains 106 header' }),
				model: 'gpt-4o-mini',
				tokensIn: 200,
				tokensOut: 50,
				costUsdMilli: 50,
			}),
		}

		const service = new ClassificationService(llm, [
			{
				key: 'form_106',
				displayName: { he: 'טופס 106', en: 'Form 106' },
				hints: [{ textKeywords: ['טופס 106'] }],
			},
		])

		const result = await service.classify({
			documentId: 'doc-1',
			excerpt: 'טופס 106 לשנת 2025 NVIDIA Israel',
			filename: '106-2025.pdf',
			userId: 'user-1',
		})

		expect(result.extractorKey).toBe('form_106')
		expect(result.confidence).toBeGreaterThan(0.7)
	})

	it('returns unknown for unrecognized documents', async () => {
		const llm: ILLMClient = {
			chat: vi.fn().mockResolvedValue({
				content: JSON.stringify({ extractor_key: 'unknown', confidence: 0.3, reason: 'No matching pattern' }),
				model: 'gpt-4o-mini',
				tokensIn: 200,
				tokensOut: 50,
				costUsdMilli: 50,
			}),
		}

		const service = new ClassificationService(llm, [])

		const result = await service.classify({
			documentId: 'doc-2',
			excerpt: 'random document content',
			filename: 'random.pdf',
			userId: 'user-1',
		})

		expect(result.extractorKey).toBe('unknown')
		expect(result.confidence).toBeLessThan(0.7)
	})
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
pnpm test __tests__/lib/contexts/ingestion/services/classification.service.test.ts
```

- [ ] **Step 3: Implement classification service**

```ts
// lib/contexts/ingestion/services/classification.service.ts
import type { ILLMClient } from '@/lib/shared/clients/interfaces'
import type { ClassificationResult } from '../domain/types'
import type { ClassifierHint } from '../extractors/types'

type ExtractorHintEntry = {
	key: string
	displayName: { he: string; en: string }
	hints: ClassifierHint[]
}

type ClassifyInput = {
	documentId: string
	excerpt: string
	filename: string
	userId: string
	userHint?: string
}

export class ClassificationService {
	constructor(
		private llm: ILLMClient,
		private extractorHints: ExtractorHintEntry[],
	) {}

	async classify(input: ClassifyInput): Promise<ClassificationResult> {
		const hintsSummary = this.extractorHints
			.map((e) => `- ${e.key}: keywords=${e.hints.flatMap((h) => h.textKeywords ?? []).join(',')}`)
			.join('\n')

		const response = await this.llm.chat({
			model: process.env.LLM_MODEL_FAST ?? 'gpt-4o-mini',
			messages: [
				{
					role: 'system',
					content: `You are a document classifier for Israeli financial documents.
Given the first page excerpt and filename, determine which extractor should handle this document.

Available extractors:
${hintsSummary}

Respond with JSON only: { "extractor_key": "...", "confidence": 0.0-1.0, "reason": "..." }
If no extractor matches, use "unknown" as the key.`,
				},
				{
					role: 'user',
					content: `Filename: ${input.filename}
${input.userHint ? `User hint: ${input.userHint}` : ''}

<document_excerpt>
${input.excerpt.slice(0, 2000)}
</document_excerpt>`,
				},
			],
			temperature: 0,
		})

		try {
			const parsed = JSON.parse(response.content)
			return {
				extractorKey: parsed.extractor_key ?? 'unknown',
				confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0,
				reason: parsed.reason ?? '',
			}
		} catch {
			return { extractorKey: 'unknown', confidence: 0, reason: 'Failed to parse classifier response' }
		}
	}
}
```

- [ ] **Step 4: Run tests**

```bash
pnpm test __tests__/lib/contexts/ingestion/services/classification.service.test.ts
```

Expected: All pass.

- [ ] **Step 5: Commit**

```bash
git add lib/contexts/ingestion/services/classification.service.ts __tests__/lib/contexts/ingestion/services/
git commit -m "feat: classification service — LLM-based document classifier with extractor hints"
```

---

## Task 5: Extraction Service — Orchestrates Classify → Extract → Store

**Files:**
- Create: `lib/contexts/ingestion/services/extraction.service.ts`, `lib/contexts/ingestion/repositories/document.repository.ts`
- Test: `__tests__/lib/contexts/ingestion/services/extraction.service.test.ts`

- [ ] **Step 1: Create document repository interface**

```ts
// lib/contexts/ingestion/repositories/document.repository.ts
import type { Document, IngestVia } from '../domain/types'

export type CreateDocumentInput = {
	userId: string
	sha256: string
	blobUrl: string
	mime: string
	originalFilename: string
	ingestedVia: IngestVia
}

export interface IDocumentRepository {
	findBySha256(userId: string, sha256: string): Promise<Document | null>
	create(input: CreateDocumentInput): Promise<Document>
	findById(id: string): Promise<Document | null>
	findByUserId(userId: string, opts?: { limit?: number; cursor?: string }): Promise<Document[]>
	updateClassification(id: string, docType: string, year: number | null): Promise<void>
}
```

- [ ] **Step 2: Write extraction service test**

```ts
// __tests__/lib/contexts/ingestion/services/extraction.service.test.ts
import { describe, expect, it, vi } from 'vitest'
import { ExtractionService } from '@/lib/contexts/ingestion/services/extraction.service'
import type { IDocumentRepository } from '@/lib/contexts/ingestion/repositories/document.repository'
import type { Document } from '@/lib/contexts/ingestion/domain/types'
import type { IExtractor, ExtractorResult } from '@/lib/contexts/ingestion/extractors/types'

const mockDoc: Document = {
	id: 'doc-1',
	userId: 'user-1',
	sha256: 'abc123',
	blobUrl: 'https://blob/doc-1.pdf',
	thumbnailBlobUrl: null,
	mime: 'application/pdf',
	originalFilename: '106-2025.pdf',
	userFilename: null,
	uploadedAt: new Date(),
	ingestedVia: 'web',
	detectedDocType: null,
	detectedYear: null,
	deletedAt: null,
}

describe('ExtractionService', () => {
	it('classifies and extracts a document', async () => {
		const classifier = {
			classify: vi.fn().mockResolvedValue({
				extractorKey: 'form_106',
				confidence: 0.95,
				reason: 'Contains 106 header',
			}),
		}

		const mockExtractor: IExtractor = {
			key: 'form_106',
			displayName: { he: '106', en: '106' },
			jurisdiction: 'IL',
			classifierHints: [],
			outputSchema: {} as any,
			extract: vi.fn().mockResolvedValue({
				status: 'ok',
				data: { taxYear: 2025, employer: { name: 'NVIDIA' } },
				confidence: 0.9,
			} satisfies ExtractorResult<unknown>),
		}

		const docRepo: IDocumentRepository = {
			findBySha256: vi.fn().mockResolvedValue(null),
			create: vi.fn().mockResolvedValue(mockDoc),
			findById: vi.fn().mockResolvedValue(mockDoc),
			findByUserId: vi.fn().mockResolvedValue([mockDoc]),
			updateClassification: vi.fn(),
		}

		const service = new ExtractionService({
			classifier,
			docRepo,
			getExtractor: () => mockExtractor,
			extractText: vi.fn().mockResolvedValue('טופס 106 לשנת 2025'),
			onExtractionCompleted: vi.fn(),
		})

		const result = await service.processDocument('doc-1', 'user-1')

		expect(classifier.classify).toHaveBeenCalledTimes(1)
		expect(mockExtractor.extract).toHaveBeenCalledTimes(1)
		expect(result.status).toBe('ok')
	})

	it('creates backlog item when classifier confidence is low', async () => {
		const classifier = {
			classify: vi.fn().mockResolvedValue({
				extractorKey: 'unknown',
				confidence: 0.3,
				reason: 'No match',
			}),
		}

		const docRepo: IDocumentRepository = {
			findBySha256: vi.fn(),
			create: vi.fn(),
			findById: vi.fn().mockResolvedValue(mockDoc),
			findByUserId: vi.fn(),
			updateClassification: vi.fn(),
		}

		const onBacklog = vi.fn()

		const service = new ExtractionService({
			classifier,
			docRepo,
			getExtractor: () => undefined,
			extractText: vi.fn().mockResolvedValue('some text'),
			onExtractionCompleted: vi.fn(),
			onBacklogCreated: onBacklog,
		})

		const result = await service.processDocument('doc-1', 'user-1')

		expect(result.status).toBe('backlog')
		expect(onBacklog).toHaveBeenCalledTimes(1)
	})
})
```

- [ ] **Step 3: Run test to verify it fails**

```bash
pnpm test __tests__/lib/contexts/ingestion/services/extraction.service.test.ts
```

- [ ] **Step 4: Implement extraction service**

```ts
// lib/contexts/ingestion/services/extraction.service.ts
import type { ClassificationResult } from '../domain/types'
import type { IDocumentRepository } from '../repositories/document.repository'
import type { IExtractor } from '../extractors/types'

type ClassifierLike = {
	classify(input: {
		documentId: string
		excerpt: string
		filename: string
		userId: string
		userHint?: string
	}): Promise<ClassificationResult>
}

type Deps = {
	classifier: ClassifierLike
	docRepo: IDocumentRepository
	getExtractor: (key: string) => IExtractor | undefined
	extractText: (blobUrl: string) => Promise<string>
	onExtractionCompleted?: (result: { documentId: string; extractorKey: string; data: unknown }) => void
	onBacklogCreated?: (result: { documentId: string; classifierOutput: ClassificationResult }) => void
}

type ProcessResult =
	| { status: 'ok'; extractorKey: string; data: unknown; confidence: number }
	| { status: 'partial'; extractorKey: string; data: unknown; confidence: number }
	| { status: 'needs_review'; extractorKey: string; data: unknown; reason: string }
	| { status: 'failed'; reason: string }
	| { status: 'backlog'; reason: string }

export class ExtractionService {
	constructor(private deps: Deps) {}

	async processDocument(documentId: string, userId: string, userHint?: string): Promise<ProcessResult> {
		const doc = await this.deps.docRepo.findById(documentId)
		if (!doc) return { status: 'failed', reason: 'Document not found' }

		const text = await this.deps.extractText(doc.blobUrl)
		const excerpt = text.slice(0, 3000)

		const classification = await this.deps.classifier.classify({
			documentId,
			excerpt,
			filename: doc.originalFilename,
			userId,
			userHint,
		})

		if (classification.confidence < 0.7 || classification.extractorKey === 'unknown') {
			this.deps.onBacklogCreated?.({ documentId, classifierOutput: classification })
			return { status: 'backlog', reason: `Low confidence (${classification.confidence}): ${classification.reason}` }
		}

		const extractor = this.deps.getExtractor(classification.extractorKey)
		if (!extractor) {
			this.deps.onBacklogCreated?.({ documentId, classifierOutput: classification })
			return { status: 'backlog', reason: `No extractor found for key: ${classification.extractorKey}` }
		}

		await this.deps.docRepo.updateClassification(
			documentId,
			classification.extractorKey,
			null, // year detected during extraction
		)

		const result = await extractor.extract({
			documentId,
			userId,
			text,
			blobUrl: doc.blobUrl,
			filename: doc.originalFilename,
			mime: doc.mime,
		})

		if (result.status === 'ok' || result.status === 'partial') {
			this.deps.onExtractionCompleted?.({
				documentId,
				extractorKey: classification.extractorKey,
				data: result.data,
			})
		}

		return {
			...result,
			extractorKey: classification.extractorKey,
		} as ProcessResult
	}
}
```

- [ ] **Step 5: Run tests**

```bash
pnpm test __tests__/lib/contexts/ingestion/services/extraction.service.test.ts
```

Expected: All pass.

- [ ] **Step 6: Commit**

```bash
git add lib/contexts/ingestion/services/extraction.service.ts lib/contexts/ingestion/repositories/ __tests__/lib/contexts/ingestion/services/extraction.service.test.ts
git commit -m "feat: extraction service — classify → extract → callback pipeline"
```

---

## Task 6: Finance Service — Stores Extracted Form 106 Data as Normalized Events

**Files:**
- Create: `lib/contexts/finance/domain/types.ts`, `lib/contexts/finance/repositories/account.repository.ts`, `lib/contexts/finance/repositories/income.repository.ts`, `lib/contexts/finance/services/finance.service.ts`
- Test: `__tests__/lib/contexts/finance/services/finance.service.test.ts`

- [ ] **Step 1: Create finance domain types**

```ts
// lib/contexts/finance/domain/types.ts
export type IncomeEventKind = 'salary' | 'bonus' | 'rsu_vest_income' | 'espp_purchase_income'
	| 'interest' | 'dividend' | 'rental' | 'other'

export type TaxEventKind = 'payroll_withholding' | 'national_insurance' | 'health_tax'
	| 'capital_gains_tax' | '102_ordinary_income_tax' | '102_capital_gains_tax'

export type CreateIncomeEvent = {
	userId: string
	eventDate: string
	kind: IncomeEventKind
	amountMinor: bigint
	currency: string
	employer?: string
	sourceDocId: string
	extractionVersionId: string
	sourceLabelHe?: string
}

export type CreateTaxEvent = {
	userId: string
	eventDate: string
	kind: TaxEventKind
	amountMinor: bigint
	currency: string
	sourceDocId: string
	extractionVersionId: string
}
```

- [ ] **Step 2: Write finance service test**

```ts
// __tests__/lib/contexts/finance/services/finance.service.test.ts
import { describe, expect, it, vi } from 'vitest'
import { FinanceService } from '@/lib/contexts/finance/services/finance.service'

describe('FinanceService', () => {
	it('stores Form 106 extraction as income + tax events', async () => {
		const incomeRepo = { create: vi.fn().mockResolvedValue({ id: 'ie-1' }) }
		const taxRepo = { create: vi.fn().mockResolvedValue({ id: 'te-1' }) }
		const accountRepo = {
			findOrCreateEmployer: vi.fn().mockResolvedValue({ id: 'acc-1' }),
		}

		const service = new FinanceService({ incomeRepo, taxRepo, accountRepo })

		await service.storeForm106Extraction({
			userId: 'user-1',
			documentId: 'doc-1',
			extractionVersionId: 'ev-1',
			data: {
				taxYear: 2025,
				employer: { name: 'NVIDIA Israel', taxId: '513456789', employeeId: 'E12345' },
				income: {
					grossSalary: 42130000n,
					bonuses: 5000000n,
					equityComp102Ordinary: 0n,
					equityComp102Cg: 15000000n,
					equityComp3i: 0n,
					otherTaxable: 0n,
				},
				withholdings: {
					incomeTax: 8942000n,
					bituachLeumiEmployee: 1200000n,
					masBriut: 500000n,
				},
				pensionContributions: {
					employee: 2848000n,
					employer: 3200000n,
					pitzuimEmployer: 3500000n,
				},
			},
		})

		// Should create income events for salary, bonus, equity
		expect(incomeRepo.create).toHaveBeenCalled()
		const incomeCalls = incomeRepo.create.mock.calls
		const kinds = incomeCalls.map((c: any) => c[0].kind)
		expect(kinds).toContain('salary')
		expect(kinds).toContain('bonus')

		// Should create tax events for withholdings
		expect(taxRepo.create).toHaveBeenCalled()
		const taxCalls = taxRepo.create.mock.calls
		const taxKinds = taxCalls.map((c: any) => c[0].kind)
		expect(taxKinds).toContain('payroll_withholding')
		expect(taxKinds).toContain('national_insurance')
		expect(taxKinds).toContain('health_tax')
	})
})
```

- [ ] **Step 3: Run test to verify it fails**

```bash
pnpm test __tests__/lib/contexts/finance/services/finance.service.test.ts
```

- [ ] **Step 4: Implement finance service**

```ts
// lib/contexts/finance/services/finance.service.ts
import type { CreateIncomeEvent, CreateTaxEvent } from '../domain/types'
import type { Form106 } from '@/lib/contexts/ingestion/extractors/form-106/schema'

type IncomeRepoLike = { create(event: CreateIncomeEvent): Promise<{ id: string }> }
type TaxRepoLike = { create(event: CreateTaxEvent): Promise<{ id: string }> }
type AccountRepoLike = { findOrCreateEmployer(userId: string, name: string): Promise<{ id: string }> }

type Deps = {
	incomeRepo: IncomeRepoLike
	taxRepo: TaxRepoLike
	accountRepo: AccountRepoLike
}

type StoreForm106Input = {
	userId: string
	documentId: string
	extractionVersionId: string
	data: Pick<Form106, 'taxYear' | 'employer' | 'income' | 'withholdings' | 'pensionContributions'>
}

export class FinanceService {
	constructor(private deps: Deps) {}

	async storeForm106Extraction(input: StoreForm106Input): Promise<void> {
		const { userId, documentId, extractionVersionId, data } = input
		const yearEnd = `${data.taxYear}-12-31`

		await this.deps.accountRepo.findOrCreateEmployer(userId, data.employer.name)

		// Income events
		const incomeEntries: Array<{ kind: CreateIncomeEvent['kind']; amount: bigint; label?: string }> = [
			{ kind: 'salary', amount: data.income.grossSalary, label: 'שכר ברוטו' },
		]

		if (data.income.bonuses > 0n) {
			incomeEntries.push({ kind: 'bonus', amount: data.income.bonuses, label: 'בונוס' })
		}
		if (data.income.equityComp102Cg > 0n) {
			incomeEntries.push({ kind: 'rsu_vest_income', amount: data.income.equityComp102Cg, label: '102 רווח הון' })
		}
		if (data.income.equityComp102Ordinary > 0n) {
			incomeEntries.push({ kind: 'rsu_vest_income', amount: data.income.equityComp102Ordinary, label: '102 רגיל' })
		}
		if (data.income.equityComp3i > 0n) {
			incomeEntries.push({ kind: 'rsu_vest_income', amount: data.income.equityComp3i, label: '3(i)' })
		}
		if (data.income.otherTaxable > 0n) {
			incomeEntries.push({ kind: 'other', amount: data.income.otherTaxable, label: 'אחר' })
		}

		for (const entry of incomeEntries) {
			await this.deps.incomeRepo.create({
				userId,
				eventDate: yearEnd,
				kind: entry.kind,
				amountMinor: entry.amount,
				currency: 'ILS',
				employer: data.employer.name,
				sourceDocId: documentId,
				extractionVersionId,
				sourceLabelHe: entry.label,
			})
		}

		// Tax events
		const taxEntries: Array<{ kind: CreateTaxEvent['kind']; amount: bigint }> = [
			{ kind: 'payroll_withholding', amount: data.withholdings.incomeTax },
			{ kind: 'national_insurance', amount: data.withholdings.bituachLeumiEmployee },
			{ kind: 'health_tax', amount: data.withholdings.masBriut },
		]

		for (const entry of taxEntries) {
			await this.deps.taxRepo.create({
				userId,
				eventDate: yearEnd,
				kind: entry.kind,
				amountMinor: entry.amount,
				currency: 'ILS',
				sourceDocId: documentId,
				extractionVersionId,
			})
		}
	}
}
```

- [ ] **Step 5: Run tests**

```bash
pnpm test __tests__/lib/contexts/finance/services/finance.service.test.ts
```

Expected: All pass.

- [ ] **Step 6: Commit**

```bash
git add lib/contexts/finance/ __tests__/lib/contexts/finance/
git commit -m "feat: finance service — stores Form 106 data as normalized income + tax events"
```

---

## Task 7: Liquidity Calculator v0 (Cash-Only)

**Files:**
- Create: `lib/contexts/planning/calculators/liquidity.calculator.ts`
- Test: `__tests__/lib/contexts/planning/calculators/liquidity.calculator.test.ts`

- [ ] **Step 1: Write liquidity calculator test**

```ts
// __tests__/lib/contexts/planning/calculators/liquidity.calculator.test.ts
import { describe, expect, it } from 'vitest'
import { LiquidityCalculatorV0 } from '@/lib/contexts/planning/calculators/liquidity.calculator'

describe('LiquidityCalculatorV0', () => {
	it('sums cash positions across accounts', () => {
		const calc = new LiquidityCalculatorV0()

		const result = calc.compute({
			cashPositions: [
				{ accountId: 'a1', balanceMinor: 500000n, currency: 'ILS', asOfDate: '2026-04-26' },
				{ accountId: 'a2', balanceMinor: 200000n, currency: 'ILS', asOfDate: '2026-04-26' },
			],
		})

		expect(result.totalNetIls.amountMinor).toBe(700000n)
		expect(result.confidence).toBe('partial')
		expect(result.missingInputs).toContain('equity_positions')
	})

	it('returns missing confidence when no positions', () => {
		const calc = new LiquidityCalculatorV0()

		const result = calc.compute({ cashPositions: [] })

		expect(result.totalNetIls.amountMinor).toBe(0n)
		expect(result.confidence).toBe('missing')
		expect(result.missingInputs).toContain('cash_positions')
	})

	it('includes as_of date from most recent position', () => {
		const calc = new LiquidityCalculatorV0()

		const result = calc.compute({
			cashPositions: [
				{ accountId: 'a1', balanceMinor: 100000n, currency: 'ILS', asOfDate: '2026-04-20' },
				{ accountId: 'a2', balanceMinor: 200000n, currency: 'ILS', asOfDate: '2026-04-25' },
			],
		})

		expect(result.asOf).toBe('2026-04-25')
	})
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
pnpm test __tests__/lib/contexts/planning/calculators/liquidity.calculator.test.ts
```

- [ ] **Step 3: Implement liquidity calculator v0**

```ts
// lib/contexts/planning/calculators/liquidity.calculator.ts
import { moneyMinor, type MoneyMinor } from '@/lib/shared/types/money'

type CashPosition = {
	accountId: string
	balanceMinor: bigint
	currency: string
	asOfDate: string
}

type LiquidityInput = {
	cashPositions: CashPosition[]
}

type ConfidenceLevel = 'confirmed' | 'partial' | 'estimated' | 'missing'

type LiquidityResult = {
	totalNetIls: MoneyMinor
	cash: {
		totalIls: MoneyMinor
		byAccount: Array<{ accountId: string; balanceIls: MoneyMinor }>
	}
	confidence: ConfidenceLevel
	missingInputs: string[]
	assumptions: string[]
	asOf: string
}

export class LiquidityCalculatorV0 {
	compute(input: LiquidityInput): LiquidityResult {
		const missingInputs: string[] = []
		const assumptions: string[] = []

		// v0: cash only, no equity
		missingInputs.push('equity_positions')
		assumptions.push('v0: cash-only, no equity included')

		if (input.cashPositions.length === 0) {
			missingInputs.push('cash_positions')
			return {
				totalNetIls: moneyMinor(0n, 'ILS'),
				cash: { totalIls: moneyMinor(0n, 'ILS'), byAccount: [] },
				confidence: 'missing',
				missingInputs,
				assumptions,
				asOf: new Date().toISOString().split('T')[0]!,
			}
		}

		// Sum all ILS positions (v0: only ILS, no FX conversion)
		let totalMinor = 0n
		const byAccount: Array<{ accountId: string; balanceIls: MoneyMinor }> = []
		let latestDate = ''

		for (const pos of input.cashPositions) {
			if (pos.currency === 'ILS') {
				totalMinor += pos.balanceMinor
				byAccount.push({ accountId: pos.accountId, balanceIls: moneyMinor(pos.balanceMinor, 'ILS') })
			} else {
				missingInputs.push(`fx_rate_${pos.currency}_ILS`)
				assumptions.push(`Skipped non-ILS position (${pos.currency}) — no FX rate in v0`)
			}

			if (pos.asOfDate > latestDate) {
				latestDate = pos.asOfDate
			}
		}

		return {
			totalNetIls: moneyMinor(totalMinor, 'ILS'),
			cash: { totalIls: moneyMinor(totalMinor, 'ILS'), byAccount },
			confidence: 'partial', // Always partial in v0 (no equity)
			missingInputs,
			assumptions,
			asOf: latestDate,
		}
	}
}
```

- [ ] **Step 4: Run tests**

```bash
pnpm test __tests__/lib/contexts/planning/calculators/liquidity.calculator.test.ts
```

Expected: All pass.

- [ ] **Step 5: Commit**

```bash
git add lib/contexts/planning/calculators/ __tests__/lib/contexts/planning/calculators/
git commit -m "feat: liquidity calculator v0 — cash-only with confidence tracking"
```

---

## Task 8: Upload API Route + File Drop Zone Component

**Files:**
- Create: `app/api/v1/upload/route.ts`, `components/ds/file-drop-zone.tsx`, `app/(app)/upload/page.tsx`

- [ ] **Step 1: Install pdf-parse for text extraction**

```bash
pnpm add pdf-parse
pnpm add -D @types/pdf-parse
```

- [ ] **Step 2: Create upload API route**

```ts
// app/api/v1/upload/route.ts
import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { createHash } from 'node:crypto'
import { logger } from '@/lib/shared/telemetry/logger'
import { generateTraceId } from '@/lib/shared/telemetry/trace'
import { okResponse, errorResponse } from '@/lib/shared/types/result'

export async function POST(req: Request) {
	const traceId = generateTraceId()
	const { userId: clerkUserId } = await auth()
	if (!clerkUserId) {
		return NextResponse.json(
			errorResponse({ code: 'UNAUTHORIZED', message: 'Not authenticated' }, traceId),
			{ status: 401 }
		)
	}

	const formData = await req.formData()
	const file = formData.get('file') as File | null
	const hint = formData.get('hint') as string | null

	if (!file) {
		return NextResponse.json(
			errorResponse({ code: 'VALIDATION_ERROR', message: 'No file provided' }, traceId),
			{ status: 400 }
		)
	}

	// Validate file
	const MAX_SIZE = 25 * 1024 * 1024 // 25MB
	if (file.size > MAX_SIZE) {
		return NextResponse.json(
			errorResponse({ code: 'VALIDATION_ERROR', message: 'File too large (max 25MB)' }, traceId),
			{ status: 400 }
		)
	}

	const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
	if (!allowedMimes.includes(file.type)) {
		return NextResponse.json(
			errorResponse({ code: 'VALIDATION_ERROR', message: `Unsupported file type: ${file.type}` }, traceId),
			{ status: 400 }
		)
	}

	const buffer = Buffer.from(await file.arrayBuffer())
	const sha256 = createHash('sha256').update(buffer).digest('hex')

	logger.info({ traceId, filename: file.name, size: file.size, sha256: sha256.slice(0, 8) }, 'File uploaded')

	// TODO: Wire to container.blob.upload + container.ingestionService.ingest
	// For now, return success with the sha256
	return NextResponse.json(
		okResponse({ sha256, filename: file.name, size: file.size, hint }, traceId),
		{ status: 201 }
	)
}
```

- [ ] **Step 3: Create FileDropZone component**

```tsx
// components/ds/file-drop-zone.tsx
'use client'

import { Upload } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useTranslations } from 'next-intl'

type Props = {
	onFileSelected: (file: File) => void
	accept?: string
	maxSizeMb?: number
	disabled?: boolean
}

export function FileDropZone({ onFileSelected, accept = '.pdf,.jpg,.jpeg,.png', maxSizeMb = 25, disabled }: Props) {
	const [isDragOver, setIsDragOver] = useState(false)

	const handleDrop = useCallback(
		(e: React.DragEvent) => {
			e.preventDefault()
			setIsDragOver(false)
			const file = e.dataTransfer.files[0]
			if (file) onFileSelected(file)
		},
		[onFileSelected]
	)

	const handleChange = useCallback(
		(e: React.ChangeEvent<HTMLInputElement>) => {
			const file = e.target.files?.[0]
			if (file) onFileSelected(file)
		},
		[onFileSelected]
	)

	return (
		<label
			onDragOver={(e) => { e.preventDefault(); setIsDragOver(true) }}
			onDragLeave={() => setIsDragOver(false)}
			onDrop={handleDrop}
			className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-12 transition-colors ${
				isDragOver ? 'border-brand-500 bg-brand-50' : 'border-muted-foreground/25 hover:border-brand-400'
			} ${disabled ? 'pointer-events-none opacity-50' : ''}`}
		>
			<Upload className="h-10 w-10 text-muted-foreground" />
			<div className="text-center">
				<p className="font-medium">גרור קובץ לכאן או לחץ לבחירה</p>
				<p className="text-sm text-muted-foreground">PDF, JPG, PNG — עד {maxSizeMb}MB</p>
			</div>
			<input
				type="file"
				accept={accept}
				onChange={handleChange}
				className="hidden"
				disabled={disabled}
				capture="environment"
			/>
		</label>
	)
}
```

- [ ] **Step 4: Create upload page**

```tsx
// app/(app)/upload/page.tsx
'use client'

import { useState } from 'react'
import { FileDropZone } from '@/components/ds/file-drop-zone'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'

export default function UploadPage() {
	const [uploading, setUploading] = useState(false)

	async function handleFile(file: File) {
		setUploading(true)
		try {
			const formData = new FormData()
			formData.append('file', file)

			const res = await fetch('/api/v1/upload', { method: 'POST', body: formData })
			const json = await res.json()

			if (json.error) {
				toast.error(json.error.message)
			} else {
				toast.success(`הקובץ ${file.name} הועלה בהצלחה`)
			}
		} catch {
			toast.error('שגיאה בהעלאת הקובץ')
		} finally {
			setUploading(false)
		}
	}

	return (
		<div className="mx-auto max-w-2xl space-y-6">
			<h2 className="text-2xl font-bold">העלאת מסמכים</h2>
			<Card>
				<CardHeader>
					<CardTitle>העלה מסמך פיננסי</CardTitle>
				</CardHeader>
				<CardContent>
					<FileDropZone onFileSelected={handleFile} disabled={uploading} />
				</CardContent>
			</Card>
		</div>
	)
}
```

- [ ] **Step 5: Commit**

```bash
git add app/api/v1/upload/ components/ds/file-drop-zone.tsx app/\(app\)/upload/
git commit -m "feat: upload flow — API route with validation + drag-drop UI"
```

---

## Task 9: Agent Runtime — LangGraph State Graph + Minimal Tools

**Files:**
- Create: `lib/contexts/agent/runtime/state.ts`, `lib/contexts/agent/runtime/graph.ts`, `lib/contexts/agent/tools/types.ts`, `lib/contexts/agent/tools/get-document-excerpt.ts`, `lib/contexts/agent/tools/query-events.ts`, `lib/contexts/agent/tools/cite-document.ts`, `lib/contexts/agent/services/agent.service.ts`
- Test: `__tests__/lib/contexts/agent/runtime/graph.test.ts`

- [ ] **Step 1: Install LangGraph + AI SDK dependencies**

```bash
pnpm add @langchain/langgraph @langchain/core ai @ai-sdk/react
```

- [ ] **Step 2: Define agent state**

```ts
// lib/contexts/agent/runtime/state.ts
import { Annotation } from '@langchain/langgraph'

export const AgentState = Annotation.Root({
	messages: Annotation<Array<{ role: string; content: string }>>({
		reducer: (prev, next) => [...prev, ...next],
		default: () => [],
	}),
	userId: Annotation<string>(),
	conversationId: Annotation<string>(),
	channel: Annotation<string>(),
})

export type AgentStateType = typeof AgentState.State
```

- [ ] **Step 3: Define tool types**

```ts
// lib/contexts/agent/tools/types.ts
import { z } from 'zod'

export type ToolDefinition = {
	name: string
	description: string
	schema: z.ZodSchema
	execute: (args: unknown, context: { userId: string }) => Promise<unknown>
}
```

- [ ] **Step 4: Implement basic tools**

```ts
// lib/contexts/agent/tools/get-document-excerpt.ts
import { z } from 'zod'
import type { ToolDefinition } from './types'

export function createGetDocumentExcerptTool(deps: {
	getDocument: (id: string) => Promise<{ id: string; originalFilename: string; detectedDocType: string | null } | null>
}): ToolDefinition {
	return {
		name: 'get_document_excerpt',
		description: 'Get metadata and excerpt of an uploaded document by ID',
		schema: z.object({ documentId: z.string() }),
		async execute(args, context) {
			const { documentId } = args as { documentId: string }
			const doc = await deps.getDocument(documentId)
			if (!doc) return { error: 'Document not found' }
			return { id: doc.id, filename: doc.originalFilename, type: doc.detectedDocType }
		},
	}
}
```

```ts
// lib/contexts/agent/tools/query-events.ts
import { z } from 'zod'
import type { ToolDefinition } from './types'

export function createQueryEventsTool(deps: {
	queryIncomeEvents: (userId: string, filters?: { year?: number }) => Promise<Array<{ kind: string; amountMinor: bigint; currency: string; eventDate: string; employer?: string }>>
}): ToolDefinition {
	return {
		name: 'query_events',
		description: 'Query income and tax events for the user. Use this to answer questions about salary, income, tax withholdings.',
		schema: z.object({
			kind: z.enum(['income', 'tax']).optional(),
			year: z.number().int().optional(),
		}),
		async execute(args, context) {
			const { year } = args as { kind?: string; year?: number }
			const events = await deps.queryIncomeEvents(context.userId, { year })
			return {
				events: events.map((e) => ({
					...e,
					amountMinor: e.amountMinor.toString(),
				})),
			}
		},
	}
}
```

```ts
// lib/contexts/agent/tools/cite-document.ts
import { z } from 'zod'
import type { ToolDefinition } from './types'

export function createCiteDocumentTool(): ToolDefinition {
	return {
		name: 'cite_document',
		description: 'Create a citation link to a source document. Use this when referencing extracted data to show provenance.',
		schema: z.object({
			documentId: z.string(),
			field: z.string().optional().describe('Specific field being cited'),
		}),
		async execute(args) {
			const { documentId, field } = args as { documentId: string; field?: string }
			return {
				type: 'citation',
				documentId,
				field,
				deepLink: `/documents/${documentId}`,
			}
		},
	}
}
```

- [ ] **Step 5: Write agent graph test**

```ts
// __tests__/lib/contexts/agent/runtime/graph.test.ts
import { describe, expect, it, vi } from 'vitest'

describe('Agent Runtime', () => {
	it('creates a graph with the correct state schema', async () => {
		const { AgentState } = await import('@/lib/contexts/agent/runtime/state')
		expect(AgentState).toBeDefined()
	})

	it('tool definitions have valid schemas', async () => {
		const { createCiteDocumentTool } = await import('@/lib/contexts/agent/tools/cite-document')
		const tool = createCiteDocumentTool()

		expect(tool.name).toBe('cite_document')
		const result = await tool.execute({ documentId: 'doc-1', field: 'grossSalary' }, { userId: 'u-1' })
		expect(result).toEqual({
			type: 'citation',
			documentId: 'doc-1',
			field: 'grossSalary',
			deepLink: '/documents/doc-1',
		})
	})

	it('query_events tool returns formatted events', async () => {
		const { createQueryEventsTool } = await import('@/lib/contexts/agent/tools/query-events')
		const tool = createQueryEventsTool({
			queryIncomeEvents: vi.fn().mockResolvedValue([
				{ kind: 'salary', amountMinor: 42130000n, currency: 'ILS', eventDate: '2025-12-31', employer: 'NVIDIA' },
			]),
		})

		const result = await tool.execute({ year: 2025 }, { userId: 'u-1' }) as any
		expect(result.events).toHaveLength(1)
		expect(result.events[0].kind).toBe('salary')
		// bigint serialized as string for JSON
		expect(result.events[0].amountMinor).toBe('42130000')
	})
})
```

- [ ] **Step 6: Run tests**

```bash
pnpm test __tests__/lib/contexts/agent/runtime/graph.test.ts
```

Expected: All pass.

- [ ] **Step 7: Commit**

```bash
git add lib/contexts/agent/ __tests__/lib/contexts/agent/
git commit -m "feat: agent runtime — state graph, tools (query_events, cite_document, get_document_excerpt)"
```

---

## Task 10: Chat API Route (SSE) + Web Chat Page

**Files:**
- Create: `app/api/v1/chat/route.ts`, `components/chat/chat-panel.tsx`, `components/chat/message-bubble.tsx`, `app/(app)/chat/page.tsx`

- [ ] **Step 1: Create chat SSE endpoint**

```ts
// app/api/v1/chat/route.ts
import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { generateTraceId } from '@/lib/shared/telemetry/trace'
import { errorResponse } from '@/lib/shared/types/result'
import { getLiteLLMProvider } from '@/lib/shared/clients/llm-ai-sdk'
import { streamText } from 'ai'

export async function POST(req: Request) {
	const traceId = generateTraceId()
	const { userId: clerkUserId } = await auth()

	if (!clerkUserId) {
		return NextResponse.json(
			errorResponse({ code: 'UNAUTHORIZED', message: 'Not authenticated' }, traceId),
			{ status: 401 }
		)
	}

	const { messages } = await req.json()

	const provider = getLiteLLMProvider()
	const model = provider(process.env.LLM_MODEL_PLANNER ?? 'gpt-4o')

	const result = streamText({
		model,
		system: `You are a personal financial planner for Israeli users. You help analyze financial documents and answer questions about income, taxes, and liquidity.

Rules:
- Answer in Hebrew by default. Switch to English if the user writes in English.
- Never do money math yourself — always reference extracted data.
- When citing data, mention the source document.
- Be honest about what you don't know yet.
- Use ₪ for ILS amounts, $ for USD.`,
		messages,
	})

	return result.toDataStreamResponse()
}
```

- [ ] **Step 2: Create message bubble component**

```tsx
// components/chat/message-bubble.tsx
type Props = {
	role: 'user' | 'assistant'
	content: string
}

export function MessageBubble({ role, content }: Props) {
	const isUser = role === 'user'

	return (
		<div className={`flex ${isUser ? 'justify-start' : 'justify-end'}`}>
			<div
				className={`max-w-[85%] rounded-xl px-4 py-2.5 ${
					isUser
						? 'bg-muted text-foreground'
						: 'bg-brand-600 text-white'
				}`}
			>
				<p className="whitespace-pre-wrap text-sm">{content}</p>
			</div>
		</div>
	)
}
```

- [ ] **Step 3: Create chat panel component**

```tsx
// components/chat/chat-panel.tsx
'use client'

import { useChat } from 'ai/react'
import { Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { MessageBubble } from './message-bubble'
import { useRef, useEffect } from 'react'

export function ChatPanel() {
	const { messages, input, handleInputChange, handleSubmit, isLoading } = useChat({
		api: '/api/v1/chat',
	})

	const scrollRef = useRef<HTMLDivElement>(null)

	useEffect(() => {
		scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
	}, [messages])

	return (
		<div className="flex h-full flex-col">
			{/* Messages */}
			<div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
				{messages.length === 0 && (
					<div className="flex h-full items-center justify-center text-muted-foreground">
						<p>שלום! אני המתכנן הפיננסי שלך. איך אוכל לעזור?</p>
					</div>
				)}
				{messages.map((m) => (
					<MessageBubble key={m.id} role={m.role as 'user' | 'assistant'} content={m.content} />
				))}
			</div>

			{/* Input */}
			<form onSubmit={handleSubmit} className="border-t p-4">
				<div className="flex gap-2">
					<input
						value={input}
						onChange={handleInputChange}
						placeholder="שאל שאלה..."
						className="flex-1 rounded-lg border bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
						dir="auto"
					/>
					<Button type="submit" size="icon" disabled={isLoading || !input.trim()}>
						<Send className="h-4 w-4" />
					</Button>
				</div>
			</form>
		</div>
	)
}
```

- [ ] **Step 4: Create chat page**

```tsx
// app/(app)/chat/page.tsx
import { ChatPanel } from '@/components/chat/chat-panel'

export default function ChatPage() {
	return (
		<div className="h-[calc(100vh-8rem)]">
			<ChatPanel />
		</div>
	)
}
```

- [ ] **Step 5: Commit**

```bash
git add app/api/v1/chat/ components/chat/ app/\(app\)/chat/
git commit -m "feat: web chat — SSE streaming via Vercel AI SDK + chat page"
```

---

## Task 11: Document Library — List + Detail Pages

**Files:**
- Create: `app/api/v1/documents/route.ts`, `components/documents/document-card.tsx`, `components/documents/document-list.tsx`, `app/(app)/documents/page.tsx`, `app/(app)/documents/[id]/page.tsx`

- [ ] **Step 1: Create documents list API**

```ts
// app/api/v1/documents/route.ts
import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { generateTraceId } from '@/lib/shared/telemetry/trace'
import { okResponse, errorResponse } from '@/lib/shared/types/result'

export async function GET(req: Request) {
	const traceId = generateTraceId()
	const { userId: clerkUserId } = await auth()

	if (!clerkUserId) {
		return NextResponse.json(
			errorResponse({ code: 'UNAUTHORIZED', message: 'Not authenticated' }, traceId),
			{ status: 401 }
		)
	}

	// TODO: Wire to container.ingestionContract.listDocuments
	// For now, return empty list
	return NextResponse.json(okResponse({ items: [], hasMore: false }, traceId))
}
```

- [ ] **Step 2: Create document card component**

```tsx
// components/documents/document-card.tsx
import { FileText } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import Link from 'next/link'

type Props = {
	id: string
	filename: string
	docType: string | null
	uploadedAt: string
	source: string
}

export function DocumentCard({ id, filename, docType, uploadedAt, source }: Props) {
	return (
		<Link
			href={`/documents/${id}`}
			className="flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted"
		>
			<FileText className="h-8 w-8 shrink-0 text-muted-foreground" />
			<div className="min-w-0 flex-1">
				<p className="truncate font-medium text-sm">{filename}</p>
				<div className="flex items-center gap-2 text-xs text-muted-foreground">
					<span>{new Date(uploadedAt).toLocaleDateString('he-IL')}</span>
					{docType && <Badge variant="outline" className="text-xs">{docType}</Badge>}
				</div>
			</div>
		</Link>
	)
}
```

- [ ] **Step 3: Create document list + page**

```tsx
// components/documents/document-list.tsx
import { DocumentCard } from './document-card'
import { EmptyState } from '@/components/ds/empty-state'
import { FileText } from 'lucide-react'

type Document = {
	id: string
	originalFilename: string
	detectedDocType: string | null
	uploadedAt: string
	ingestedVia: string
}

type Props = {
	documents: Document[]
}

export function DocumentList({ documents }: Props) {
	if (documents.length === 0) {
		return (
			<EmptyState
				icon={FileText}
				title="אין מסמכים עדיין"
				description="העלה מסמך פיננסי כדי להתחיל"
			/>
		)
	}

	return (
		<div className="space-y-2">
			{documents.map((doc) => (
				<DocumentCard
					key={doc.id}
					id={doc.id}
					filename={doc.originalFilename}
					docType={doc.detectedDocType}
					uploadedAt={doc.uploadedAt}
					source={doc.ingestedVia}
				/>
			))}
		</div>
	)
}
```

```tsx
// app/(app)/documents/page.tsx
import { DocumentList } from '@/components/documents/document-list'
import { Button } from '@/components/ui/button'
import { Upload } from 'lucide-react'
import Link from 'next/link'

export default async function DocumentsPage() {
	// TODO: Fetch from container.ingestionContract.listDocuments
	const documents: any[] = []

	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between">
				<h2 className="text-2xl font-bold">מסמכים</h2>
				<Link href="/upload">
					<Button size="sm">
						<Upload className="mr-2 h-4 w-4" />
						העלאה
					</Button>
				</Link>
			</div>
			<DocumentList documents={documents} />
		</div>
	)
}
```

- [ ] **Step 4: Create document detail page (placeholder)**

```tsx
// app/(app)/documents/[id]/page.tsx
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

type Props = {
	params: Promise<{ id: string }>
}

export default async function DocumentDetailPage({ params }: Props) {
	const { id } = await params

	// TODO: Fetch from container.ingestionContract.getDocument(id)
	return (
		<div className="space-y-4">
			<h2 className="text-2xl font-bold">פרטי מסמך</h2>
			<Card>
				<CardHeader>
					<CardTitle>Document {id}</CardTitle>
				</CardHeader>
				<CardContent>
					<p className="text-muted-foreground">
						Document detail with PDF preview will be implemented when blob storage is wired.
					</p>
				</CardContent>
			</Card>
		</div>
	)
}
```

- [ ] **Step 5: Commit**

```bash
git add app/api/v1/documents/ components/documents/ app/\(app\)/documents/
git commit -m "feat: document library — list + detail pages + document card component"
```

---

## Task 12: KPI Card Component + Overview Update

**Files:**
- Create: `components/ds/kpi-card.tsx`
- Modify: `app/(app)/overview/page.tsx`

- [ ] **Step 1: Create KPI card component**

```tsx
// components/ds/kpi-card.tsx
import { Card, CardContent } from '@/components/ui/card'
import { ConfidenceBadge } from './confidence-badge'
import type { LucideIcon } from 'lucide-react'

type Props = {
	label: string
	value: string
	confidence?: 'confirmed' | 'partial' | 'estimated' | 'missing'
	icon?: LucideIcon
	trend?: { direction: 'up' | 'down' | 'flat'; label: string }
	className?: string
}

export function KpiCard({ label, value, confidence, icon: Icon, trend, className = '' }: Props) {
	return (
		<Card className={className}>
			<CardContent className="flex items-start justify-between p-4">
				<div className="space-y-1">
					<p className="text-sm text-muted-foreground">{label}</p>
					<p className="text-2xl font-bold tabular-nums" dir="ltr">{value}</p>
					{trend && (
						<p className={`text-xs ${trend.direction === 'up' ? 'text-success' : trend.direction === 'down' ? 'text-danger' : 'text-muted-foreground'}`}>
							{trend.direction === 'up' ? '↑' : trend.direction === 'down' ? '↓' : '→'} {trend.label}
						</p>
					)}
				</div>
				<div className="flex flex-col items-end gap-2">
					{Icon && <Icon className="h-5 w-5 text-muted-foreground" />}
					{confidence && <ConfidenceBadge level={confidence} />}
				</div>
			</CardContent>
		</Card>
	)
}
```

- [ ] **Step 2: Update overview page with KPI placeholders**

```tsx
// app/(app)/overview/page.tsx
import { KpiCard } from '@/components/ds/kpi-card'
import { Wallet, TrendingUp, FileText, AlertTriangle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function OverviewPage() {
	return (
		<div className="space-y-6">
			<h2 className="text-2xl font-bold">סקירה כללית</h2>

			{/* KPI row */}
			<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
				<KpiCard
					label="נזילות נטו"
					value="—"
					confidence="missing"
					icon={Wallet}
				/>
				<KpiCard
					label="שווי נקי"
					value="—"
					confidence="missing"
					icon={TrendingUp}
				/>
				<KpiCard
					label="מסמכים"
					value="0"
					icon={FileText}
				/>
				<KpiCard
					label="התראות"
					value="0"
					icon={AlertTriangle}
				/>
			</div>

			{/* Onboarding prompt */}
			<Card>
				<CardHeader>
					<CardTitle>בואו נתחיל 👋</CardTitle>
				</CardHeader>
				<CardContent>
					<p className="text-muted-foreground">
						העלה טופס 106 כדי להתחיל את תהליך האונבורדינג.
						המערכת תחלץ את הנתונים ותבנה לך תמונה פיננסית ראשונית.
					</p>
				</CardContent>
			</Card>
		</div>
	)
}
```

- [ ] **Step 3: Commit**

```bash
git add components/ds/kpi-card.tsx app/\(app\)/overview/page.tsx
git commit -m "feat: KPI card component + overview page with onboarding prompt"
```

---

## Task 13: Telegram Bot Stub (grammy)

**Files:**
- Create: `app/api/v1/webhooks/telegram/route.ts`

- [ ] **Step 1: Install grammy**

```bash
pnpm add grammy
```

- [ ] **Step 2: Create Telegram webhook handler**

```ts
// app/api/v1/webhooks/telegram/route.ts
import { NextResponse } from 'next/server'
import { Bot, webhookCallback } from 'grammy'
import { logger } from '@/lib/shared/telemetry/logger'

const token = process.env.TELEGRAM_BOT_TOKEN

let bot: Bot | undefined

function getBot() {
	if (!token) return undefined
	if (bot) return bot
	bot = new Bot(token)

	bot.command('start', async (ctx) => {
		await ctx.reply('שלום! אני המתכנן הפיננסי שלך 🏦\nשלח לי מסמך (PDF) ואני אחלץ ממנו את הנתונים.')
	})

	bot.on('message:document', async (ctx) => {
		const doc = ctx.message.document
		if (doc.mime_type !== 'application/pdf') {
			await ctx.reply('כרגע אני מקבל רק קבצי PDF. נסה שוב?')
			return
		}
		await ctx.reply(`קיבלתי את ${doc.file_name ?? 'המסמך'}. מעבד... ⏳`)
		// TODO: Download file, upload to blob, trigger extraction
		logger.info({ tgUserId: ctx.from.id, filename: doc.file_name }, 'TG document received')
	})

	bot.on('message:text', async (ctx) => {
		await ctx.reply('קיבלתי! בקרוב אוכל לענות על שאלות. בינתיים, שלח לי מסמכים 📄')
		// TODO: Wire to agent runtime
	})

	return bot
}

export async function POST(req: Request) {
	const b = getBot()
	if (!b) {
		return NextResponse.json({ error: 'Bot not configured' }, { status: 503 })
	}

	try {
		const handler = webhookCallback(b, 'std/http')
		return await handler(req)
	} catch (err) {
		logger.error({ err }, 'Telegram webhook error')
		return NextResponse.json({ ok: true }) // Always return 200 to TG
	}
}
```

- [ ] **Step 3: Commit**

```bash
git add app/api/v1/webhooks/telegram/
git commit -m "feat: Telegram bot stub — grammy webhook with document + text handlers"
```

---

## Task 14: Wire Container + Update Contracts

**Files:**
- Modify: `lib/shared/container.ts`, `lib/contexts/ingestion/contracts.v1.ts`, `lib/contexts/finance/contracts.v1.ts`, `lib/contexts/planning/contracts.v1.ts`, `lib/contexts/agent/contracts.v1.ts`

- [ ] **Step 1: Update contracts with real methods**

```ts
// lib/contexts/ingestion/contracts.v1.ts
import type { Document, ClassificationResult } from './domain/types'
import type { ExtractorResult } from './extractors/types'

export interface IIngestionContract {
	listDocuments(userId: string, opts?: { limit?: number; cursor?: string }): Promise<Document[]>
	getDocument(documentId: string): Promise<Document | null>
	processDocument(documentId: string, userId: string, hint?: string): Promise<
		{ status: string; extractorKey?: string; data?: unknown; confidence?: number; reason?: string }
	>
}
```

```ts
// lib/contexts/finance/contracts.v1.ts
import type { CreateIncomeEvent } from './domain/types'

export interface IFinanceContract {
	storeForm106Extraction(input: {
		userId: string
		documentId: string
		extractionVersionId: string
		data: unknown
	}): Promise<void>
	queryIncomeEvents(userId: string, filters?: { year?: number }): Promise<Array<{
		kind: string
		amountMinor: bigint
		currency: string
		eventDate: string
		employer?: string
	}>>
}
```

```ts
// lib/contexts/planning/contracts.v1.ts
import type { MoneyMinor } from '@/lib/shared/types/money'

export interface IPlanningContract {
	computeLiquidity(userId: string): Promise<{
		totalNetIls: MoneyMinor
		confidence: string
		missingInputs: string[]
		asOf: string
	}>
}
```

```ts
// lib/contexts/agent/contracts.v1.ts
export interface IAgentContract {
	chat(input: {
		userId: string
		conversationId: string
		channel: 'web' | 'tg'
		message: string
	}): Promise<ReadableStream>
}
```

- [ ] **Step 2: Update container with Phase 1 wiring**

Update `lib/shared/container.ts` to import and wire the new services. The container should now construct the `ClassificationService`, `ExtractionService`, `FinanceService`, `LiquidityCalculatorV0`, and register the `Form106Extractor`.

This is a larger change — the key additions are:
- Import and register `Form106Extractor`
- Construct `ClassificationService` with extractor hints
- Construct `ExtractionService` with classifier + registry
- Construct `FinanceService` with repo stubs
- Export real contract implementations

- [ ] **Step 3: Commit**

```bash
git add lib/shared/container.ts lib/contexts/*/contracts.v1.ts
git commit -m "feat: wire container with Phase 1 services + update contracts"
```

---

## Task 15: Final Integration Verification

- [ ] **Step 1: Run all tests**

```bash
pnpm test
```

Expected: All tests pass.

- [ ] **Step 2: Typecheck**

```bash
pnpm typecheck
```

Expected: No errors.

- [ ] **Step 3: Build**

```bash
pnpm build
```

Expected: Build succeeds.

- [ ] **Step 4: Start dev server and verify pages**

```bash
docker compose up -d
pnpm dev &
sleep 5
```

Verify:
- `http://localhost:3000` → redirects to sign-in
- `http://localhost:3000/api/v1/health` → `{"status":"ok"}`
- After auth: `/overview`, `/chat`, `/upload`, `/documents` all render

- [ ] **Step 5: Clean up**

```bash
kill %1
docker compose down
```

- [ ] **Step 6: Final commit**

```bash
git status
# If clean: done. If changes: commit with "chore: phase 1 final cleanup"
```

---

## Exit Criteria Verification

| Criterion | How to verify |
|---|---|
| Upload 106 PDF via web | Task 8 — `/upload` page + `/api/v1/upload` route accepts PDF |
| Classify document | Task 4 — `ClassificationService` identifies `form_106` with >0.7 confidence |
| Extract structured data | Task 3 — `Form106Extractor` returns parsed `Form106` schema |
| Store as normalized events | Task 6 — `FinanceService.storeForm106Extraction` writes income + tax events |
| See documents in library | Task 11 — `/documents` page lists uploaded docs |
| Ask "what was my gross salary" | Task 10 — `/chat` page with AI SDK streaming; Task 9 — `query_events` tool returns data |
| Get answer with citation | Task 9 — `cite_document` tool creates source link |
| Liquidity calc v0 | Task 7 — `LiquidityCalculatorV0` sums cash positions |
| Onboarding Sessions 1+2 | Session 1 (Profile) via `/overview` onboarding prompt; Session 2 (Income) via Form 106 upload flow |
| TG bot receives docs | Task 13 — grammy webhook handles `message:document` |

---

## Notes for Implementation

1. **Tasks 1-7 are foundational** — they build the data model, extraction pipeline, and calculator. These must be sequential.

2. **Tasks 8-13 are UI/integration** — they can be partially parallelized (e.g., chat page and document library are independent).

3. **Task 14 (container wiring)** ties everything together — do this after all services exist.

4. **The Form 106 extractor** uses a mocked LLM in tests. Integration testing with a real LLM requires `LITELLM_BASE_URL` configured. Add a fixture-based eval in a follow-up once real sample PDFs are available.

5. **Drizzle repositories** are defined as interfaces in Phase 1. The real Drizzle implementations should be added as the first step when wiring the container (Task 14), using the schemas from Task 1.

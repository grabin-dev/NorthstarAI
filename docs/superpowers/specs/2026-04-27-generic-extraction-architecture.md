# Generic Extraction Architecture — Phase 2

## Goal

Replace the hardcoded form-106-specific extraction→storage pipeline with a
generic, locale-aware, easily extensible architecture where adding a new form
type in any jurisdiction requires only adding a single directory with a
definition file and an LLM prompt — zero migrations, zero container.ts edits,
zero new repositories.

## Architecture Overview

```
Upload → Classify → Extract → Validate → Map to Events → Store
           │            │          │            │
     classifier uses    │    Zod schema from    │
     hints from ────────┘    FormType def   ────┘
     FormType registry                    toEvents() from
                                          FormType def
                                               │
                                               ▼
                                      financial_events table
                                      (single unified table)
```

### What changes from Phase 1

| Component | Phase 1 (current) | Phase 2 (this spec) |
|---|---|---|
| Event storage | `income_events`, `tax_events`, `fees_events` (separate typed tables) | `financial_events` (single table, common columns + JSONB) |
| Extraction→events mapping | Hardcoded `if form_106` in container.ts | `FormTypeDefinition.toEvents()` per form type |
| Form type registration | `registerForm106(llm)` manual call | Auto-discovered from `form-types/{jurisdiction}/{key}/` dirs |
| Extractor construction | `Form106Extractor` class with baked-in LLM prompt | Generic `LLMExtractor` driven by `instructions.md` + output schema from definition |
| Agent `query_events` tool | Queries `income_events` only | Queries `financial_events` with category/kind filters |
| Per-type repos | `IncomeRepository`, `TaxRepository`, etc. | `FinancialEventRepository` (single) |

### What stays the same

- `documents` table, `extraction_versions` table, `extraction_backlog` table — unchanged
- `IJobQueue` interface + env-based implementation selection
- Blob client (upload/download)
- PDF text extraction (`PdfParseClient` / `unpdf`)
- LLM client (`ILLMClient` via LiteLLM/NVIDIA Inference Hub)
- `accounts`, `equity_grants`, `vesting_events`, `equity_transactions`, `liabilities`, `assets`, `goals`, `market_prices` — these are not event tables, they stay as-is

---

## 1. `financial_events` Table

Replaces `income_events`, `tax_events`, `fees_events`. Single source of truth
for all extracted financial data points.

```sql
CREATE TABLE financial_events (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id),
  document_id     UUID REFERENCES documents(id),
  extraction_version_id UUID REFERENCES extraction_versions(id),

  -- Discrimination
  jurisdiction    TEXT NOT NULL,          -- 'IL', 'US', 'UK', 'CA'
  category        TEXT NOT NULL,          -- 'income', 'tax', 'pension', 'fee', 'insurance'
  kind            TEXT NOT NULL,          -- 'salary', 'bonus', 'payroll_withholding', etc.

  -- Common financial fields (cover 90% of agent queries)
  event_date      DATE NOT NULL,
  tax_year        INT,                    -- derived from event_date or explicit in form
  amount_minor    BIGINT NOT NULL,        -- agorot, cents, etc.
  currency        TEXT NOT NULL DEFAULT 'ILS',
  counterparty    TEXT,                   -- employer, bank, broker, insurer

  -- Extensibility
  data            JSONB NOT NULL DEFAULT '{}',  -- type-specific overflow fields (NOT the full extraction — that's in extraction_versions.raw_output_json)
  schema_key      TEXT NOT NULL,          -- form type key that produced this, e.g. 'form_106'
  schema_version  INT NOT NULL DEFAULT 1, -- tracks data shape evolution

  -- Provenance
  label_key       TEXT,                   -- i18n key for display: 'income.salary', 'tax.payroll_withholding'
  superseded_by   UUID,

  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Agent queries: "what income did user X have?"
CREATE INDEX financial_events_user_cat_date ON financial_events(user_id, category, event_date);
-- Tax summaries: "all events for user X in tax year 2025"
CREATE INDEX financial_events_user_year ON financial_events(user_id, tax_year, jurisdiction);
-- Provenance: "which events came from document Y?"
CREATE INDEX financial_events_doc ON financial_events(document_id);
-- Type-specific queries when needed
CREATE INDEX financial_events_data_gin ON financial_events USING GIN(data);
```

### Drizzle schema

```ts
// lib/contexts/finance/db/schema.ts — replaces incomeEvents + taxEvents + feesEvents
export const financialEvents = pgTable('financial_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  documentId: uuid('document_id').references(() => documents.id),
  extractionVersionId: uuid('extraction_version_id'),
  jurisdiction: text('jurisdiction').notNull(),
  category: text('category').notNull(),
  kind: text('kind').notNull(),
  eventDate: date('event_date').notNull(),
  taxYear: integer('tax_year'),
  amountMinor: bigint('amount_minor', { mode: 'bigint' }).notNull(),
  currency: text('currency').notNull().default('ILS'),
  counterparty: text('counterparty'),
  data: jsonb('data').notNull().default({}),
  schemaKey: text('schema_key').notNull(),
  schemaVersion: integer('schema_version').notNull().default(1),
  labelKey: text('label_key'),
  supersededBy: uuid('superseded_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('financial_events_user_cat_date').on(t.userId, t.category, t.eventDate),
  index('financial_events_user_year').on(t.userId, t.taxYear, t.jurisdiction),
  index('financial_events_doc').on(t.documentId),
])
```

### Drop old tables

Migration drops: `income_events`, `tax_events`, `fees_events`.
No data migration needed (early stage, dev data only).

---

## 2. `FormTypeDefinition` and the Form Type Registry

### The definition type

```ts
// lib/contexts/ingestion/form-types/types.ts

type Jurisdiction = 'IL' | 'US' | 'UK' | 'CA'

type FormTypeDefinition = {
  key: string                                // 'form_106'
  jurisdiction: Jurisdiction                  // 'IL'
  displayName: Record<string, string>         // { he: 'טופס 106', en: 'Form 106' }
  classifierHints: ClassifierHint[]
  outputSchema: ZodSchema                     // validates raw LLM extraction output
  toEvents: (
    extracted: unknown,
    meta: {
      userId: string
      documentId: string
      extractionVersionId: string
      jurisdiction: Jurisdiction
    },
  ) => FinancialEventInput[]                  // pure function: extraction → events
}

type FinancialEventInput = {
  category: string
  kind: string
  eventDate: string
  taxYear?: number
  amountMinor: bigint
  currency: string
  counterparty?: string
  data?: Record<string, unknown>
  labelKey?: string
}
```

### Directory structure

```
lib/contexts/ingestion/form-types/
  types.ts                    ← FormTypeDefinition type
  registry.ts                 ← auto-discovers and loads definitions
  IL/
    form-106/
      definition.ts           ← exports FormTypeDefinition
      instructions.md         ← LLM extraction prompt
    form-857/
      definition.ts
      instructions.md
  US/
    w2/
      definition.ts
      instructions.md
```

### Auto-discovery registry

```ts
// lib/contexts/ingestion/form-types/registry.ts

const formTypes = new Map<string, FormTypeDefinition>()

export function registerFormType(def: FormTypeDefinition) {
  formTypes.set(def.key, def)
}

export function getFormType(key: string): FormTypeDefinition | undefined {
  return formTypes.get(key)
}

export function getFormTypesForJurisdiction(j: Jurisdiction): FormTypeDefinition[] {
  return [...formTypes.values()].filter(d => d.jurisdiction === j || d.jurisdiction === '*' as any)
}

export function getAllClassifierHints(): Array<{ key: string; hints: ClassifierHint[] }> {
  return [...formTypes.values()].map(d => ({ key: d.key, hints: d.classifierHints }))
}
```

At startup, each form type's `definition.ts` calls `registerFormType()` (same
pattern as today's `registerForm106`). The container calls a single
`registerAllFormTypes()` function that imports all definition files.

### Example: form-106 definition (migrated from current code)

```ts
// lib/contexts/ingestion/form-types/IL/form-106/definition.ts

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { registerFormType } from '../../registry'
import { Form106Schema } from './schema'
import type { FormTypeDefinition } from '../../types'

const instructions = readFileSync(
  join(process.cwd(), 'lib/contexts/ingestion/form-types/IL/form-106/instructions.md'),
  'utf-8',
)

const definition: FormTypeDefinition = {
  key: 'form_106',
  jurisdiction: 'IL',
  displayName: { he: 'טופס 106 — סיכום שנתי', en: 'Form 106 — Annual Income Summary' },
  classifierHints: [
    { textKeywords: ['טופס 106', '106 טופס'], filenamePattern: /106/i },
  ],
  outputSchema: Form106Schema,
  toEvents(extracted, meta) {
    const data = Form106Schema.parse(extracted)
    const base = {
      eventDate: `${data.taxYear}-12-31`,
      taxYear: data.taxYear,
      currency: 'ILS',
      counterparty: data.employer.name,
    }
    return [
      {
        category: 'income', kind: 'salary',
        amountMinor: data.income.grossSalary,
        labelKey: 'income.gross_salary',
        ...base,
      },
      {
        category: 'income', kind: 'bonus',
        amountMinor: data.income.bonuses,
        labelKey: 'income.bonuses',
        ...base,
      },
      {
        category: 'income', kind: 'rsu_vest_income',
        amountMinor: data.income.equityComp102Ordinary + data.income.equityComp102Cg,
        labelKey: 'income.equity_comp',
        data: {
          equityComp102Ordinary: data.income.equityComp102Ordinary.toString(),
          equityComp102Cg: data.income.equityComp102Cg.toString(),
          equityComp3i: data.income.equityComp3i.toString(),
        },
        ...base,
      },
      {
        category: 'tax', kind: 'payroll_withholding',
        amountMinor: data.withholdings.incomeTax,
        labelKey: 'tax.income_tax_withheld',
        ...base,
      },
      {
        category: 'tax', kind: 'national_insurance',
        amountMinor: data.withholdings.bituachLeumiEmployee,
        labelKey: 'tax.bituach_leumi',
        ...base,
      },
      {
        category: 'tax', kind: 'health_tax',
        amountMinor: data.withholdings.masBriut,
        labelKey: 'tax.mas_briut',
        ...base,
      },
    ].filter(e => e.amountMinor > 0n)
  },
}

registerFormType(definition)
export default definition
```

---

## 3. Generic LLM Extractor

Replace the per-form-type `Form106Extractor` class with a single generic
extractor that is parameterised by the form type definition.

```ts
// lib/contexts/ingestion/extractors/llm-extractor.ts

export class LLMExtractor implements IExtractor {
  readonly key: string
  readonly displayName: Record<string, string>
  readonly jurisdiction: string
  readonly classifierHints: ClassifierHint[]
  readonly outputSchema: ZodSchema

  constructor(
    private formType: FormTypeDefinition,
    private llm: ILLMClient,
    private instructions: string,
  ) {
    this.key = formType.key
    this.displayName = formType.displayName
    this.jurisdiction = formType.jurisdiction
    this.classifierHints = formType.classifierHints
    this.outputSchema = formType.outputSchema
  }

  async extract(input: ExtractorInput): Promise<ExtractorResult<unknown>> {
    const response = await this.llm.chat({
      model: process.env.LLM_MODEL_EXTRACTOR ?? 'gpt-4o',
      messages: [
        { role: 'system', content: `You are a document data extractor.\n\n${this.instructions}` },
        { role: 'user', content: `Extract data from this document. Return ONLY valid JSON.\n\nDocument (${input.filename}):\n\n${input.text}` },
      ],
      temperature: 0,
    })

    let parsed: unknown
    try {
      parsed = JSON.parse(stripJsonFences(response.content))
    } catch {
      return { status: 'failed', reason: `Not valid JSON: ${response.content.slice(0, 200)}` }
    }

    const result = this.formType.outputSchema.safeParse(parsed)
    if (result.success) {
      return { status: 'ok', data: result.data, confidence: 0.85 }
    }
    return {
      status: 'needs_review',
      data: parsed,
      reason: `Validation failed: ${result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ')}`,
    }
  }
}
```

One class, N form types. Each form type's `instructions.md` and `outputSchema`
drive the behaviour.

---

## 4. Generic `onExtractionCompleted` in Container

Replace the hardcoded form_106 branch:

```ts
// In container.ts — onExtractionCompleted callback
async (documentId, extractorKey, result) => {
  const v = await extractionVersionRepo.create({ ... })

  // Generic: look up the form type, call toEvents(), store
  const formType = getFormType(extractorKey)
  if (formType && (result.status === 'ok' || result.status === 'partial')) {
    const doc = await docRepo.findById(documentId)
    if (!doc) return
    const events = formType.toEvents(result.data, {
      userId: doc.userId,
      documentId,
      extractionVersionId: v.id,
      jurisdiction: formType.jurisdiction,
    })
    await financialEventRepo.createMany(
      events.map(e => ({
        ...e,
        userId: doc.userId,
        documentId,
        extractionVersionId: v.id,
        jurisdiction: formType.jurisdiction,
        schemaKey: formType.key,
      })),
    )
  }
}
```

No `if` branches per form type. Ever.

---

## 5. `FinancialEventRepository`

Single repository replacing `IncomeRepository`, `TaxRepository`, `FeesRepository`.

```ts
// lib/contexts/finance/repositories/financial-event.repository.ts

export type CreateFinancialEventInput = {
  userId: string
  documentId?: string
  extractionVersionId?: string
  jurisdiction: string
  category: string
  kind: string
  eventDate: string
  taxYear?: number
  amountMinor: bigint
  currency: string
  counterparty?: string
  data?: Record<string, unknown>
  schemaKey: string
  schemaVersion?: number
  labelKey?: string
}

export interface IFinancialEventRepository {
  create(input: CreateFinancialEventInput): Promise<{ id: string }>
  createMany(inputs: CreateFinancialEventInput[]): Promise<{ ids: string[] }>
  findByUser(
    userId: string,
    filters?: {
      category?: string
      kind?: string
      year?: number
      jurisdiction?: string
    },
  ): Promise<FinancialEvent[]>
}
```

The agent's `query_events` tool calls `financialEventRepo.findByUser()` with
optional category/kind/year/jurisdiction filters.

---

## 6. Updated Agent `query_events` Tool

```ts
const QueryEventsSchema = z.object({
  category: z.string().optional(),  // 'income', 'tax', 'pension'
  kind: z.string().optional(),      // 'salary', 'bonus'
  year: z.number().optional(),
  jurisdiction: z.string().optional(),
})

// execute:
const events = await deps.queryFinancialEvents(context.userId, {
  category: parsed.category,
  kind: parsed.kind,
  year: parsed.year,
  jurisdiction: parsed.jurisdiction,
})
```

---

## 7. Job Execution Strategy (Infra)

### Dev (devcontainer)

- In-process via `WaitUntilJobQueue` (current, unchanged)
- Same Postgres, Minio, LLM endpoint

### Prod (Vercel)

- Fast extractions (<60s): `waitUntil()` in upload route (current)
- Heavy extractions: self-invoke `POST /api/internal/extract` to get a
  separate 300s function lifetime

```ts
// lib/shared/job-queue/vercel.job-queue.ts
export class VercelJobQueue implements IJobQueue {
  async enqueue(job: Job): Promise<JobRef> {
    const id = newId()
    if (job.kind === 'extract-document') {
      // Self-invoke internal endpoint for isolated function lifetime
      const baseUrl = process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : 'http://localhost:3000'
      fetch(`${baseUrl}/api/internal/extract`, {
        method: 'POST',
        headers: { 'x-internal-secret': process.env.INTERNAL_API_SECRET! },
        body: JSON.stringify({ jobId: id, ...job }),
      }).catch(() => {}) // fire-and-forget
    }
    return { id }
  }
}
```

```ts
// app/api/internal/extract/route.ts
export const maxDuration = 300

export async function POST(req: Request) {
  // Verify internal secret
  // Execute extraction job
  // Update job_runs table with result
}
```

The `IJobQueue` interface stays the same. Container picks implementation
based on `process.env.VERCEL ? VercelJobQueue : WaitUntilJobQueue`.

---

## 8. FinanceService Simplification

`FinanceService` no longer needs per-form methods. It becomes:

```ts
export class FinanceService {
  constructor(private deps: {
    financialEventRepo: IFinancialEventRepository
    accountRepo: IAccountRepository
    // equity, liability, asset repos stay — they're not event tables
  }) {}

  // Generic
  async storeExtractionEvents(events: CreateFinancialEventInput[]): Promise<void> {
    await this.deps.financialEventRepo.createMany(events)
  }

  // Computation methods stay
  async getIncomeByYear(userId: string, year: number) { ... }
  async getTaxSummary(userId: string, year: number) { ... }
}
```

`storeForm106Extraction` is deleted. The `toEvents()` mapping in the form
type definition replaces it.

---

## 9. Files Changed / Created

### New files
- `lib/contexts/ingestion/form-types/types.ts` — `FormTypeDefinition`, `FinancialEventInput`
- `lib/contexts/ingestion/form-types/registry.ts` — auto-discovery registry
- `lib/contexts/ingestion/form-types/IL/form-106/definition.ts` — migrated from `Form106Extractor`
- `lib/contexts/ingestion/form-types/IL/form-106/schema.ts` — moved from `extractors/form-106/`
- `lib/contexts/ingestion/form-types/IL/form-106/instructions.md` — moved
- `lib/contexts/ingestion/extractors/llm-extractor.ts` — generic extractor
- `lib/contexts/finance/repositories/financial-event.repository.ts` — interface
- `lib/contexts/finance/repositories/financial-event.repository.drizzle.ts` — impl
- `lib/shared/job-queue/vercel.job-queue.ts` — Vercel self-invoke queue
- `app/api/internal/extract/route.ts` — internal extraction endpoint

### Modified files
- `lib/contexts/finance/db/schema.ts` — add `financialEvents`, remove `incomeEvents`, `taxEvents`, `feesEvents`
- `lib/shared/container.ts` — generic wiring, env-based job queue selection
- `lib/contexts/agent/tools/query-events.ts` — query `financial_events`
- `lib/contexts/agent/services/agent.service.ts` — use `financialEventRepo`
- `lib/contexts/finance/services/finance.service.ts` — remove per-form methods, add generic
- DB migration — new table + drop old tables

### Deleted files
- `lib/contexts/ingestion/extractors/form-106/extractor.ts` — replaced by generic `LLMExtractor`
- `lib/contexts/ingestion/extractors/form-106/schema.ts` — moved to form-types
- `lib/contexts/ingestion/extractors/form-106/instructions.md` — moved
- `lib/contexts/finance/repositories/income.repository.ts` + `.drizzle.ts`
- `lib/contexts/finance/repositories/tax.repository.ts` + `.drizzle.ts`

### Kept unchanged
- `lib/contexts/ingestion/extractors/types.ts` — `IExtractor` interface stays
- `lib/contexts/ingestion/extractors/registry.ts` — extractor registry stays (populated by generic `LLMExtractor` instances)
- All non-event finance tables (`accounts`, `equity_grants`, `assets`, etc.)

---

## 10. Migration Plan (Drizzle)

```sql
-- Create new table
CREATE TABLE financial_events ( ... );
CREATE INDEX ...;

-- Drop old tables (no data to migrate — early stage)
DROP TABLE IF EXISTS fees_events;
DROP TABLE IF EXISTS tax_events;
DROP TABLE IF EXISTS income_events;
```

---

## 11. Testing Strategy

- **Unit tests per form type definition**: `toEvents()` is a pure function — test with known extraction output, assert event array shape
- **Unit test generic `LLMExtractor`**: mock LLM, verify schema validation and error handling
- **Unit test `FinancialEventRepository`**: DB integration test (same pattern as existing)
- **E2E**: upload PDF → verify `financial_events` rows → chat query returns data

---

## 12. Out of Scope

- OCR fallback (still Phase 3+)
- Multi-document batch extraction
- `expected_forms` / notification system
- Admin backlog UI
- pgcrypto / RLS
- Conversation persistence
- Adding new form types beyond form_106 (this spec builds the framework; Tier 1-2 forms are separate tasks)

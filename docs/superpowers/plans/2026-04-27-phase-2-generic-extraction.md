# Phase 2: Generic Extraction Architecture — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the hardcoded form-106-specific extraction→storage pipeline with a generic, locale-aware, extensible architecture where adding a new form type requires only a single directory — zero migrations, zero container.ts edits.

**Architecture:** Unified `financial_events` table with common columns + JSONB. `FormTypeDefinition` registry with `toEvents()` pure functions per form type. Generic `LLMExtractor` class driven by per-form-type `instructions.md` + Zod schema. Env-based job queue selection (Vercel self-invoke vs devcontainer in-process).

**Tech Stack:** TypeScript, Drizzle ORM, Postgres, Zod, AI SDK v5, Next.js 16, Vitest.

**Spec:** `docs/superpowers/specs/2026-04-27-generic-extraction-architecture.md`

**Pre-requisite:** Phase 1 is complete and committed on `main`. The dev environment should have `pnpm install` run so all deps are available.

---

## File structure summary

**New files (12):**
- `lib/contexts/ingestion/form-types/types.ts` — `FormTypeDefinition`, `FinancialEventInput` types
- `lib/contexts/ingestion/form-types/registry.ts` — form type registry (register, get, getAllHints)
- `lib/contexts/ingestion/form-types/IL/form-106/definition.ts` — form-106 `FormTypeDefinition` with `toEvents()`
- `lib/contexts/ingestion/form-types/IL/form-106/schema.ts` — moved from `extractors/form-106/schema.ts`
- `lib/contexts/ingestion/form-types/IL/form-106/instructions.md` — moved from `extractors/form-106/instructions.md`
- `lib/contexts/ingestion/extractors/llm-extractor.ts` — generic `LLMExtractor` class
- `lib/contexts/finance/repositories/financial-event.repository.ts` — `IFinancialEventRepository` interface
- `lib/contexts/finance/repositories/financial-event.repository.drizzle.ts` — Drizzle impl
- `lib/shared/job-queue/vercel.job-queue.ts` — Vercel self-invoke queue
- `app/api/internal/extract/route.ts` — internal extraction endpoint for Vercel
- `__tests__/lib/contexts/ingestion/form-types/IL/form-106/definition.test.ts`
- `__tests__/lib/contexts/finance/repositories/financial-event.repository.test.ts`

**Modified files (8):**
- `lib/contexts/finance/db/schema.ts` — add `financialEvents`, remove `incomeEvents`/`taxEvents`/`feesEvents`
- `lib/contexts/finance/domain/types.ts` — replace per-form event types with generic `FinancialEvent`
- `lib/contexts/finance/services/finance.service.ts` — remove `storeForm106Extraction`, add generic methods
- `lib/shared/container.ts` — generic wiring, form type registry, env-based job queue
- `lib/shared/env.ts` — add `INTERNAL_API_SECRET` env var
- `lib/contexts/agent/tools/query-events.ts` — query `financial_events` with category/jurisdiction filters
- `lib/contexts/agent/services/agent.service.ts` — use `IFinancialEventRepository` instead of `IIncomeRepository`
- `__tests__/lib/contexts/finance/services/finance.service.test.ts` — rewrite for generic service

**Deleted files (8):**
- `lib/contexts/ingestion/extractors/form-106/extractor.ts`
- `lib/contexts/ingestion/extractors/form-106/schema.ts`
- `lib/contexts/ingestion/extractors/form-106/instructions.md`
- `lib/contexts/finance/repositories/income.repository.ts`
- `lib/contexts/finance/repositories/income.repository.drizzle.ts`
- `lib/contexts/finance/repositories/tax.repository.ts`
- `lib/contexts/finance/repositories/tax.repository.drizzle.ts`
- `__tests__/lib/contexts/ingestion/extractors/form-106/extractor.test.ts`

---

## Task 1: FormTypeDefinition types and FinancialEventInput

**Files:**
- Create: `lib/contexts/ingestion/form-types/types.ts`

- [ ] **Step 1: Create the types file**

```ts
// lib/contexts/ingestion/form-types/types.ts
import type { z } from 'zod'
import type { ClassifierHint } from '../extractors/types'

export type Jurisdiction = 'IL' | 'US' | 'UK' | 'CA'

export type FinancialEventInput = {
	category: string
	kind: string
	eventDate: string
	taxYear?: number | undefined
	amountMinor: bigint
	currency: string
	counterparty?: string | undefined
	data?: Record<string, unknown> | undefined
	labelKey?: string | undefined
}

export type ExtractionMeta = {
	userId: string
	documentId: string
	extractionVersionId: string
	jurisdiction: Jurisdiction
}

export type FormTypeDefinition = {
	key: string
	jurisdiction: Jurisdiction
	displayName: Record<string, string>
	classifierHints: ClassifierHint[]
	outputSchema: z.ZodType
	instructions: string
	toEvents: (extracted: unknown, meta: ExtractionMeta) => FinancialEventInput[]
}
```

- [ ] **Step 2: Verify typecheck**

Run: `pnpm tsc --noEmit 2>&1 | grep -v pdf-parse`
Expected: no new errors.

- [ ] **Step 3: Commit**

```bash
git add lib/contexts/ingestion/form-types/types.ts
git commit -m "feat(ingestion): add FormTypeDefinition and FinancialEventInput types"
```

---

## Task 2: Form type registry

**Files:**
- Create: `lib/contexts/ingestion/form-types/registry.ts`
- Test: `__tests__/lib/contexts/ingestion/form-types/registry.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// __tests__/lib/contexts/ingestion/form-types/registry.test.ts
import { describe, expect, it, beforeEach } from 'vitest'
import {
	registerFormType,
	getFormType,
	getAllFormTypes,
	getAllClassifierHints,
	clearFormTypes,
} from '@/lib/contexts/ingestion/form-types/registry'
import type { FormTypeDefinition } from '@/lib/contexts/ingestion/form-types/types'
import { z } from 'zod'

const fakeDef: FormTypeDefinition = {
	key: 'test_form',
	jurisdiction: 'IL',
	displayName: { he: 'טופס בדיקה', en: 'Test Form' },
	classifierHints: [{ textKeywords: ['test'] }],
	outputSchema: z.object({ value: z.number() }),
	instructions: 'Extract value.',
	toEvents: (data, meta) => [{
		category: 'income',
		kind: 'salary',
		eventDate: '2025-12-31',
		amountMinor: 100n,
		currency: 'ILS',
	}],
}

describe('form type registry', () => {
	beforeEach(() => clearFormTypes())

	it('registers and retrieves a form type', () => {
		registerFormType(fakeDef)
		expect(getFormType('test_form')).toBe(fakeDef)
	})

	it('returns undefined for unknown key', () => {
		expect(getFormType('nonexistent')).toBeUndefined()
	})

	it('returns all registered form types', () => {
		registerFormType(fakeDef)
		expect(getAllFormTypes()).toHaveLength(1)
	})

	it('returns classifier hints for all form types', () => {
		registerFormType(fakeDef)
		const hints = getAllClassifierHints()
		expect(hints).toHaveLength(1)
		expect(hints[0]!.key).toBe('test_form')
		expect(hints[0]!.hints[0]!.textKeywords).toContain('test')
	})
})
```

- [ ] **Step 2: Run, expect FAIL**

Run: `pnpm test __tests__/lib/contexts/ingestion/form-types/registry.test.ts`

- [ ] **Step 3: Implement the registry**

```ts
// lib/contexts/ingestion/form-types/registry.ts
import type { ClassifierHint } from '../extractors/types'
import type { FormTypeDefinition } from './types'

const formTypes = new Map<string, FormTypeDefinition>()

export function registerFormType(def: FormTypeDefinition) {
	formTypes.set(def.key, def)
}

export function getFormType(key: string): FormTypeDefinition | undefined {
	return formTypes.get(key)
}

export function getAllFormTypes(): FormTypeDefinition[] {
	return [...formTypes.values()]
}

export function getAllClassifierHints(): Array<{
	key: string
	displayName: Record<string, string>
	hints: ClassifierHint[]
}> {
	return [...formTypes.values()].map((d) => ({
		key: d.key,
		displayName: d.displayName,
		hints: d.classifierHints,
	}))
}

/** For testing only — clears all registered form types. */
export function clearFormTypes() {
	formTypes.clear()
}
```

- [ ] **Step 4: Run, expect PASS**

Run: `pnpm test __tests__/lib/contexts/ingestion/form-types/registry.test.ts`

- [ ] **Step 5: Commit**

```bash
git add lib/contexts/ingestion/form-types/registry.ts \
        __tests__/lib/contexts/ingestion/form-types/registry.test.ts
git commit -m "feat(ingestion): form type registry with register/get/getAllHints"
```

---

## Task 3: `financial_events` Drizzle schema + migration

**Files:**
- Modify: `lib/contexts/finance/db/schema.ts`
- Modify: `lib/contexts/finance/domain/types.ts`

- [ ] **Step 1: Replace `incomeEvents`, `taxEvents`, `feesEvents` with `financialEvents` in schema**

In `lib/contexts/finance/db/schema.ts`, remove the `incomeEvents`, `taxEvents`, and `feesEvents` table definitions (keep `accounts`, `cashPositions`, `equityGrants`, `vestingEvents`, `equityTransactions`, `liabilities`, `assets`, `goals`, `marketPrices`).

Add:

```ts
import { integer } from 'drizzle-orm/pg-core'
import { documents } from '@/lib/contexts/ingestion/db/schema'
```

And add the new table:

```ts
export const financialEvents = pgTable(
	'financial_events',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id),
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
	},
	(t) => [
		index('financial_events_user_cat_date').on(t.userId, t.category, t.eventDate),
		index('financial_events_user_year').on(t.userId, t.taxYear, t.jurisdiction),
		index('financial_events_doc').on(t.documentId),
	],
)
```

- [ ] **Step 2: Update domain types**

Replace `lib/contexts/finance/domain/types.ts` with:

```ts
export type FinancialEvent = {
	id: string
	userId: string
	documentId: string | null
	extractionVersionId: string | null
	jurisdiction: string
	category: string
	kind: string
	eventDate: string
	taxYear: number | null
	amountMinor: bigint
	currency: string
	counterparty: string | null
	data: Record<string, unknown>
	schemaKey: string
	schemaVersion: number
	labelKey: string | null
	createdAt: Date
	updatedAt: Date
}

export type CreateFinancialEventInput = {
	userId: string
	documentId?: string | undefined
	extractionVersionId?: string | undefined
	jurisdiction: string
	category: string
	kind: string
	eventDate: string
	taxYear?: number | undefined
	amountMinor: bigint
	currency: string
	counterparty?: string | undefined
	data?: Record<string, unknown> | undefined
	schemaKey: string
	schemaVersion?: number | undefined
	labelKey?: string | undefined
}
```

- [ ] **Step 3: Generate the Drizzle migration**

Run: `pnpm db:generate`

This will produce a migration SQL file in `drizzle/`. Verify it creates `financial_events` and drops `income_events`, `tax_events`, `fees_events`. If Drizzle doesn't auto-detect the drops, manually add `DROP TABLE` statements to the migration.

- [ ] **Step 4: Apply migration to dev database**

Run inside devcontainer:
```bash
docker exec finance_devcontainer-app-1 sh -c "cd /workspace && pnpm db:migrate"
```

Or if running locally: `pnpm db:migrate`

- [ ] **Step 5: Commit**

```bash
git add lib/contexts/finance/db/schema.ts \
        lib/contexts/finance/domain/types.ts \
        drizzle/
git commit -m "feat(finance): unified financial_events table, drop income/tax/fees tables"
```

---

## Task 4: FinancialEventRepository

**Files:**
- Create: `lib/contexts/finance/repositories/financial-event.repository.ts`
- Create: `lib/contexts/finance/repositories/financial-event.repository.drizzle.ts`
- Test: `__tests__/lib/contexts/finance/repositories/financial-event.repository.test.ts`

- [ ] **Step 1: Write the interface**

```ts
// lib/contexts/finance/repositories/financial-event.repository.ts
import type { CreateFinancialEventInput, FinancialEvent } from '../domain/types'

export interface IFinancialEventRepository {
	create(input: CreateFinancialEventInput): Promise<{ id: string }>
	createMany(inputs: CreateFinancialEventInput[]): Promise<{ ids: string[] }>
	findByUser(
		userId: string,
		filters?: {
			category?: string | undefined
			kind?: string | undefined
			year?: number | undefined
			jurisdiction?: string | undefined
		},
	): Promise<FinancialEvent[]>
}
```

- [ ] **Step 2: Write the failing test**

```ts
// __tests__/lib/contexts/finance/repositories/financial-event.repository.test.ts
import { describe, expect, it } from 'vitest'
import { getDrizzle } from '@/lib/shared/db/client'
import { DrizzleFinancialEventRepository } from '@/lib/contexts/finance/repositories/financial-event.repository.drizzle'
import { DrizzleUserRepository } from '@/lib/contexts/identity/repositories/user.repository.drizzle'

const d = process.env.DATABASE_URL ? describe : describe.skip

d('DrizzleFinancialEventRepository', () => {
	it('creates and retrieves financial events', async () => {
		const db = getDrizzle(process.env.DATABASE_URL!)
		const userRepo = new DrizzleUserRepository(db)
		const repo = new DrizzleFinancialEventRepository(db)

		const u = await userRepo.create({
			clerkUserId: `clerk_fe_${Date.now()}`,
			email: `fe_${Date.now()}@dev.local`,
		})

		const { ids } = await repo.createMany([
			{
				userId: u.id,
				jurisdiction: 'IL',
				category: 'income',
				kind: 'salary',
				eventDate: '2025-12-31',
				taxYear: 2025,
				amountMinor: 50000000n,
				currency: 'ILS',
				counterparty: 'NVIDIA',
				schemaKey: 'form_106',
				labelKey: 'income.gross_salary',
			},
			{
				userId: u.id,
				jurisdiction: 'IL',
				category: 'tax',
				kind: 'payroll_withholding',
				eventDate: '2025-12-31',
				taxYear: 2025,
				amountMinor: 18000000n,
				currency: 'ILS',
				schemaKey: 'form_106',
				labelKey: 'tax.income_tax_withheld',
			},
		])

		expect(ids).toHaveLength(2)

		const incomeEvents = await repo.findByUser(u.id, { category: 'income' })
		expect(incomeEvents).toHaveLength(1)
		expect(incomeEvents[0]!.kind).toBe('salary')
		expect(incomeEvents[0]!.amountMinor).toBe(50000000n)

		const taxEvents = await repo.findByUser(u.id, { category: 'tax' })
		expect(taxEvents).toHaveLength(1)

		const byYear = await repo.findByUser(u.id, { year: 2025 })
		expect(byYear).toHaveLength(2)
	})
})
```

- [ ] **Step 3: Run, expect FAIL**

Run: `pnpm test __tests__/lib/contexts/finance/repositories/financial-event.repository.test.ts`

- [ ] **Step 4: Implement the Drizzle repository**

```ts
// lib/contexts/finance/repositories/financial-event.repository.drizzle.ts
import { and, eq, gte, lt } from 'drizzle-orm'
import type { DrizzleClient } from '@/lib/shared/db/client'
import { financialEvents } from '../db/schema'
import type { CreateFinancialEventInput, FinancialEvent } from '../domain/types'
import type { IFinancialEventRepository } from './financial-event.repository'

function rowToEvent(row: typeof financialEvents.$inferSelect): FinancialEvent {
	return {
		id: row.id,
		userId: row.userId,
		documentId: row.documentId,
		extractionVersionId: row.extractionVersionId,
		jurisdiction: row.jurisdiction,
		category: row.category,
		kind: row.kind,
		eventDate: row.eventDate,
		taxYear: row.taxYear,
		amountMinor: row.amountMinor,
		currency: row.currency,
		counterparty: row.counterparty,
		data: (row.data ?? {}) as Record<string, unknown>,
		schemaKey: row.schemaKey,
		schemaVersion: row.schemaVersion,
		labelKey: row.labelKey,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt,
	}
}

export class DrizzleFinancialEventRepository implements IFinancialEventRepository {
	constructor(private readonly db: DrizzleClient) {}

	async create(input: CreateFinancialEventInput): Promise<{ id: string }> {
		const rows = await this.db
			.insert(financialEvents)
			.values({
				userId: input.userId,
				documentId: input.documentId,
				extractionVersionId: input.extractionVersionId,
				jurisdiction: input.jurisdiction,
				category: input.category,
				kind: input.kind,
				eventDate: input.eventDate,
				taxYear: input.taxYear,
				amountMinor: input.amountMinor,
				currency: input.currency,
				counterparty: input.counterparty,
				data: (input.data ?? {}) as object,
				schemaKey: input.schemaKey,
				schemaVersion: input.schemaVersion ?? 1,
				labelKey: input.labelKey,
			})
			.returning({ id: financialEvents.id })
		return { id: rows[0]!.id }
	}

	async createMany(inputs: CreateFinancialEventInput[]): Promise<{ ids: string[] }> {
		if (inputs.length === 0) return { ids: [] }
		const rows = await this.db
			.insert(financialEvents)
			.values(
				inputs.map((input) => ({
					userId: input.userId,
					documentId: input.documentId,
					extractionVersionId: input.extractionVersionId,
					jurisdiction: input.jurisdiction,
					category: input.category,
					kind: input.kind,
					eventDate: input.eventDate,
					taxYear: input.taxYear,
					amountMinor: input.amountMinor,
					currency: input.currency,
					counterparty: input.counterparty,
					data: (input.data ?? {}) as object,
					schemaKey: input.schemaKey,
					schemaVersion: input.schemaVersion ?? 1,
					labelKey: input.labelKey,
				})),
			)
			.returning({ id: financialEvents.id })
		return { ids: rows.map((r) => r.id) }
	}

	async findByUser(
		userId: string,
		filters?: {
			category?: string | undefined
			kind?: string | undefined
			year?: number | undefined
			jurisdiction?: string | undefined
		},
	): Promise<FinancialEvent[]> {
		const conditions = [eq(financialEvents.userId, userId)]

		if (filters?.category) {
			conditions.push(eq(financialEvents.category, filters.category))
		}
		if (filters?.kind) {
			conditions.push(eq(financialEvents.kind, filters.kind))
		}
		if (filters?.jurisdiction) {
			conditions.push(eq(financialEvents.jurisdiction, filters.jurisdiction))
		}
		if (filters?.year !== undefined) {
			conditions.push(gte(financialEvents.eventDate, `${filters.year}-01-01`))
			conditions.push(lt(financialEvents.eventDate, `${filters.year + 1}-01-01`))
		}

		const rows = await this.db
			.select()
			.from(financialEvents)
			.where(and(...conditions))

		return rows.map(rowToEvent)
	}
}
```

- [ ] **Step 5: Run, expect PASS (skips without DATABASE_URL)**

Run: `pnpm test __tests__/lib/contexts/finance/repositories/financial-event.repository.test.ts`

- [ ] **Step 6: Commit**

```bash
git add lib/contexts/finance/repositories/financial-event.repository.ts \
        lib/contexts/finance/repositories/financial-event.repository.drizzle.ts \
        __tests__/lib/contexts/finance/repositories/financial-event.repository.test.ts
git commit -m "feat(finance): FinancialEventRepository with create/createMany/findByUser"
```

---

## Task 5: Move form-106 to form-types directory + add toEvents()

**Files:**
- Create: `lib/contexts/ingestion/form-types/IL/form-106/definition.ts`
- Move: `lib/contexts/ingestion/extractors/form-106/schema.ts` → `lib/contexts/ingestion/form-types/IL/form-106/schema.ts`
- Move: `lib/contexts/ingestion/extractors/form-106/instructions.md` → `lib/contexts/ingestion/form-types/IL/form-106/instructions.md`
- Test: `__tests__/lib/contexts/ingestion/form-types/IL/form-106/definition.test.ts`

- [ ] **Step 1: Copy schema.ts and instructions.md to new location**

```bash
mkdir -p lib/contexts/ingestion/form-types/IL/form-106
cp lib/contexts/ingestion/extractors/form-106/schema.ts \
   lib/contexts/ingestion/form-types/IL/form-106/schema.ts
cp lib/contexts/ingestion/extractors/form-106/instructions.md \
   lib/contexts/ingestion/form-types/IL/form-106/instructions.md
```

- [ ] **Step 2: Write the failing test for toEvents()**

```ts
// __tests__/lib/contexts/ingestion/form-types/IL/form-106/definition.test.ts
import { describe, expect, it } from 'vitest'
import { form106Definition } from '@/lib/contexts/ingestion/form-types/IL/form-106/definition'

describe('form-106 definition', () => {
	it('has correct metadata', () => {
		expect(form106Definition.key).toBe('form_106')
		expect(form106Definition.jurisdiction).toBe('IL')
		expect(form106Definition.displayName.he).toContain('106')
	})

	it('toEvents produces income + tax events from extraction output', () => {
		const extracted = {
			taxYear: 2025,
			employer: { name: 'NVIDIA Israel', taxId: '513456789', employeeId: 'E100' },
			personal: { idNumber: '123456789', fullName: 'ישראל ישראלי' },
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
		}

		const meta = {
			userId: 'u-1',
			documentId: 'd-1',
			extractionVersionId: 'v-1',
			jurisdiction: 'IL' as const,
		}

		const events = form106Definition.toEvents(extracted, meta)

		const incomeEvents = events.filter((e) => e.category === 'income')
		const taxEvents = events.filter((e) => e.category === 'tax')

		expect(incomeEvents.length).toBeGreaterThanOrEqual(2) // salary + bonuses + equity
		expect(taxEvents).toHaveLength(3) // payroll_withholding, national_insurance, health_tax

		const salary = incomeEvents.find((e) => e.kind === 'salary')
		expect(salary).toBeDefined()
		expect(salary!.amountMinor).toBe(42130000n)
		expect(salary!.counterparty).toBe('NVIDIA Israel')
		expect(salary!.eventDate).toBe('2025-12-31')
		expect(salary!.currency).toBe('ILS')

		const payroll = taxEvents.find((e) => e.kind === 'payroll_withholding')
		expect(payroll).toBeDefined()
		expect(payroll!.amountMinor).toBe(8942000n)
	})

	it('filters out zero-amount events', () => {
		const extracted = {
			taxYear: 2025,
			employer: { name: 'Test', taxId: '000', employeeId: 'E1' },
			personal: { idNumber: '000', fullName: 'Test' },
			income: {
				grossSalary: 10000n,
				bonuses: 0n,
				equityComp102Ordinary: 0n,
				equityComp102Cg: 0n,
				equityComp3i: 0n,
				otherTaxable: 0n,
			},
			withholdings: { incomeTax: 2000n, bituachLeumiEmployee: 500n, masBriut: 300n },
			pensionContributions: { employee: 0n, employer: 0n, pitzuimEmployer: 0n },
		}

		const events = form106Definition.toEvents(extracted, {
			userId: 'u', documentId: 'd', extractionVersionId: 'v', jurisdiction: 'IL',
		})

		const incomeEvents = events.filter((e) => e.category === 'income')
		expect(incomeEvents).toHaveLength(1) // only salary, bonuses is 0
		expect(incomeEvents[0]!.kind).toBe('salary')
	})
})
```

- [ ] **Step 3: Run, expect FAIL**

Run: `pnpm test __tests__/lib/contexts/ingestion/form-types/IL/form-106/definition.test.ts`

- [ ] **Step 4: Implement the definition**

```ts
// lib/contexts/ingestion/form-types/IL/form-106/definition.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FormTypeDefinition } from '../../types'
import { Form106Schema } from './schema'

const instructions = readFileSync(
	join(process.cwd(), 'lib/contexts/ingestion/form-types/IL/form-106/instructions.md'),
	'utf-8',
)

export const form106Definition: FormTypeDefinition = {
	key: 'form_106',
	jurisdiction: 'IL',
	displayName: { he: 'טופס 106 — סיכום שנתי', en: 'Form 106 — Annual Income Summary' },
	classifierHints: [
		{ textKeywords: ['טופס 106', '106 טופס'], filenamePattern: /106/i },
	],
	outputSchema: Form106Schema,
	instructions,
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
				category: 'income',
				kind: 'salary',
				amountMinor: data.income.grossSalary,
				labelKey: 'income.gross_salary',
				...base,
			},
			{
				category: 'income',
				kind: 'bonus',
				amountMinor: data.income.bonuses,
				labelKey: 'income.bonuses',
				...base,
			},
			{
				category: 'income',
				kind: 'rsu_vest_income',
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
				category: 'income',
				kind: 'other',
				amountMinor: data.income.otherTaxable,
				labelKey: 'income.other_taxable',
				...base,
			},
			{
				category: 'tax',
				kind: 'payroll_withholding',
				amountMinor: data.withholdings.incomeTax,
				labelKey: 'tax.income_tax_withheld',
				...base,
			},
			{
				category: 'tax',
				kind: 'national_insurance',
				amountMinor: data.withholdings.bituachLeumiEmployee,
				labelKey: 'tax.bituach_leumi',
				...base,
			},
			{
				category: 'tax',
				kind: 'health_tax',
				amountMinor: data.withholdings.masBriut,
				labelKey: 'tax.mas_briut',
				...base,
			},
		].filter((e) => e.amountMinor > 0n)
	},
}
```

- [ ] **Step 5: Run, expect PASS**

Run: `pnpm test __tests__/lib/contexts/ingestion/form-types/IL/form-106/definition.test.ts`

- [ ] **Step 6: Commit**

```bash
git add lib/contexts/ingestion/form-types/IL/form-106/ \
        __tests__/lib/contexts/ingestion/form-types/IL/form-106/
git commit -m "feat(ingestion): form-106 FormTypeDefinition with toEvents()"
```

---

## Task 6: Generic LLMExtractor

**Files:**
- Create: `lib/contexts/ingestion/extractors/llm-extractor.ts`
- Test: `__tests__/lib/contexts/ingestion/extractors/llm-extractor.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// __tests__/lib/contexts/ingestion/extractors/llm-extractor.test.ts
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { LLMExtractor } from '@/lib/contexts/ingestion/extractors/llm-extractor'
import type { FormTypeDefinition } from '@/lib/contexts/ingestion/form-types/types'

const TestSchema = z.object({ value: z.number() })

const testDef: FormTypeDefinition = {
	key: 'test_form',
	jurisdiction: 'IL',
	displayName: { he: 'בדיקה', en: 'Test' },
	classifierHints: [],
	outputSchema: TestSchema,
	instructions: 'Extract the value field.',
	toEvents: () => [],
}

function mockLlm(content: string) {
	return {
		chat: vi.fn().mockResolvedValue({
			content,
			model: 'test',
			tokensIn: 0,
			tokensOut: 0,
			costUsdMilli: 0,
		}),
	}
}

describe('LLMExtractor', () => {
	it('extracts and validates against outputSchema', async () => {
		const llm = mockLlm('{"value": 42}')
		const extractor = new LLMExtractor(testDef, llm as any)

		const result = await extractor.extract({
			documentId: 'd', userId: 'u', text: 'doc text',
			blobUrl: 'b', filename: 'f.pdf', mime: 'application/pdf',
		})

		expect(result.status).toBe('ok')
		if (result.status === 'ok') {
			expect(result.data).toEqual({ value: 42 })
			expect(result.confidence).toBe(0.85)
		}
	})

	it('strips json fences from LLM output', async () => {
		const llm = mockLlm('```json\n{"value": 99}\n```')
		const extractor = new LLMExtractor(testDef, llm as any)

		const result = await extractor.extract({
			documentId: 'd', userId: 'u', text: 'doc text',
			blobUrl: 'b', filename: 'f.pdf', mime: 'application/pdf',
		})

		expect(result.status).toBe('ok')
	})

	it('returns failed on non-JSON LLM output', async () => {
		const llm = mockLlm('sorry I cannot help')
		const extractor = new LLMExtractor(testDef, llm as any)

		const result = await extractor.extract({
			documentId: 'd', userId: 'u', text: 'doc text',
			blobUrl: 'b', filename: 'f.pdf', mime: 'application/pdf',
		})

		expect(result.status).toBe('failed')
	})

	it('returns needs_review on schema validation failure', async () => {
		const llm = mockLlm('{"wrong_field": "x"}')
		const extractor = new LLMExtractor(testDef, llm as any)

		const result = await extractor.extract({
			documentId: 'd', userId: 'u', text: 'doc text',
			blobUrl: 'b', filename: 'f.pdf', mime: 'application/pdf',
		})

		expect(result.status).toBe('needs_review')
	})

	it('inherits metadata from the form type definition', () => {
		const llm = mockLlm('')
		const extractor = new LLMExtractor(testDef, llm as any)

		expect(extractor.key).toBe('test_form')
		expect(extractor.jurisdiction).toBe('IL')
		expect(extractor.displayName.en).toBe('Test')
	})
})
```

- [ ] **Step 2: Run, expect FAIL**

Run: `pnpm test __tests__/lib/contexts/ingestion/extractors/llm-extractor.test.ts`

- [ ] **Step 3: Implement**

```ts
// lib/contexts/ingestion/extractors/llm-extractor.ts
import type { ILLMClient } from '@/lib/shared/clients/interfaces'
import type { FormTypeDefinition } from '../form-types/types'
import type { ClassifierHint, ExtractorInput, ExtractorResult, IExtractor } from './types'

function stripJsonFences(s: string): string {
	const trimmed = s.trim()
	const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
	return fenced ? (fenced[1] ?? trimmed) : trimmed
}

export class LLMExtractor implements IExtractor {
	readonly key: string
	readonly displayName: Record<string, string>
	readonly jurisdiction: string
	readonly classifierHints: ClassifierHint[]
	readonly outputSchema: FormTypeDefinition['outputSchema']

	constructor(
		private formType: FormTypeDefinition,
		private llm: ILLMClient,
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
				{
					role: 'system',
					content: `You are a document data extractor. Follow these instructions precisely:\n\n${this.formType.instructions}`,
				},
				{
					role: 'user',
					content: `Extract data from this document. Return ONLY valid JSON, no markdown fences or extra text.\n\nDocument (filename: ${input.filename}):\n\n${input.text}`,
				},
			],
			temperature: 0,
		})

		let parsed: unknown
		try {
			parsed = JSON.parse(stripJsonFences(response.content))
		} catch {
			return {
				status: 'failed',
				reason: `LLM response is not valid JSON: ${response.content.slice(0, 200)}`,
			}
		}

		const result = this.formType.outputSchema.safeParse(parsed)
		if (result.success) {
			return { status: 'ok', data: result.data, confidence: 0.85 }
		}

		return {
			status: 'needs_review',
			data: parsed as Partial<unknown>,
			reason: `Schema validation failed: ${result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`,
		}
	}
}
```

- [ ] **Step 4: Run, expect PASS**

Run: `pnpm test __tests__/lib/contexts/ingestion/extractors/llm-extractor.test.ts`

- [ ] **Step 5: Commit**

```bash
git add lib/contexts/ingestion/extractors/llm-extractor.ts \
        __tests__/lib/contexts/ingestion/extractors/llm-extractor.test.ts
git commit -m "feat(ingestion): generic LLMExtractor driven by FormTypeDefinition"
```

---

## Task 7: Update query-events tool + AgentService for financial_events

**Files:**
- Modify: `lib/contexts/agent/tools/query-events.ts`
- Modify: `lib/contexts/agent/services/agent.service.ts`

- [ ] **Step 1: Update query-events.ts**

Replace the contents of `lib/contexts/agent/tools/query-events.ts`:

```ts
import { z } from 'zod'
import type { ToolDefinition } from './types'

const QueryEventsSchema = z.object({
	category: z.string().optional(),
	kind: z.string().optional(),
	year: z.coerce.number().optional(),
	jurisdiction: z.string().optional(),
})

export type FinancialEventResult = {
	id: string
	category: string
	kind: string
	amountMinor: bigint
	currency: string
	eventDate: string
	counterparty: string | null
	jurisdiction: string
}

export type QueryFinancialEventsDep = (
	userId: string,
	filter: {
		category?: string | undefined
		kind?: string | undefined
		year?: number | undefined
		jurisdiction?: string | undefined
	},
) => Promise<Array<FinancialEventResult>>

function serialiseEvent(event: FinancialEventResult): Record<string, unknown> {
	return {
		id: event.id,
		category: event.category,
		kind: event.kind,
		amountMinor: event.amountMinor.toString(),
		currency: event.currency,
		eventDate: event.eventDate,
		counterparty: event.counterparty,
		jurisdiction: event.jurisdiction,
	}
}

export function createQueryEventsTool(deps: {
	queryFinancialEvents: QueryFinancialEventsDep
}): ToolDefinition {
	return {
		name: 'query_events',
		description:
			'Query financial events (income, tax, pension, fees). Filter by category, kind, year, and/or jurisdiction.',
		schema: QueryEventsSchema,
		async execute(args: unknown, context: { userId: string }) {
			const parsed = QueryEventsSchema.parse(args)
			const events = await deps.queryFinancialEvents(context.userId, {
				category: parsed.category,
				kind: parsed.kind,
				year: parsed.year,
				jurisdiction: parsed.jurisdiction,
			})
			return events.map(serialiseEvent)
		},
	}
}
```

- [ ] **Step 2: Update agent.service.ts**

Replace `IIncomeRepository` dependency with `IFinancialEventRepository`:

Change the import and constructor:
```ts
import type { IFinancialEventRepository } from '@/lib/contexts/finance/repositories/financial-event.repository'
```

Change constructor deps:
```ts
constructor(
	private deps: {
		docRepo: IDocumentRepository
		financialEventRepo: IFinancialEventRepository
		model: LanguageModel
	},
) {}
```

Replace the `createQueryEventsTool` wiring:
```ts
createQueryEventsTool({
	queryFinancialEvents: async (userId, filter) => {
		const events = await this.deps.financialEventRepo.findByUser(userId, filter)
		return events.map((e) => ({
			id: e.id,
			category: e.category,
			kind: e.kind,
			amountMinor: e.amountMinor,
			currency: e.currency,
			eventDate: e.eventDate,
			counterparty: e.counterparty,
			jurisdiction: e.jurisdiction,
		}))
	},
}),
```

- [ ] **Step 3: Verify typecheck**

Run: `pnpm tsc --noEmit`

- [ ] **Step 4: Commit**

```bash
git add lib/contexts/agent/tools/query-events.ts \
        lib/contexts/agent/services/agent.service.ts
git commit -m "feat(agent): query_events tool queries unified financial_events"
```

---

## Task 8: Rewire container.ts — generic extraction pipeline

**Files:**
- Modify: `lib/shared/container.ts`

This is the critical integration task. Replace form-106-specific wiring with the generic pipeline.

- [ ] **Step 1: Update imports**

Remove:
```ts
import { DrizzleIncomeRepository } from '../contexts/finance/repositories/income.repository.drizzle'
import { DrizzleTaxRepository } from '../contexts/finance/repositories/tax.repository.drizzle'
import { registerForm106 } from '../contexts/ingestion/extractors/form-106/extractor'
```

Add:
```ts
import { DrizzleFinancialEventRepository } from '../contexts/finance/repositories/financial-event.repository.drizzle'
import { form106Definition } from '../contexts/ingestion/form-types/IL/form-106/definition'
import { registerFormType, getFormType, getAllClassifierHints } from '../contexts/ingestion/form-types/registry'
import { LLMExtractor } from '../contexts/ingestion/extractors/llm-extractor'
import { registerExtractor } from '../contexts/ingestion/extractors/registry'
```

- [ ] **Step 2: Replace form registration + repos**

Replace `registerForm106(llm)` and the classifier hints with:

```ts
// Register all form types
registerFormType(form106Definition)
// ... future form types registered here

// Build generic extractors from form type definitions + register them
for (const def of getAllFormTypes()) {
	registerExtractor(new LLMExtractor(def, llm))
}

const classificationService = new ClassificationService(llm, getAllClassifierHints())
```

Import `getAllFormTypes` from the registry.

- [ ] **Step 3: Replace incomeRepo/taxRepo with financialEventRepo**

Replace:
```ts
const incomeRepo = new DrizzleIncomeRepository(db)
const taxRepo = new DrizzleTaxRepository(db)
const accountRepo = new DrizzleAccountRepository(db)
const financeService = new FinanceService({ incomeRepo, taxRepo, accountRepo })
```

With:
```ts
const financialEventRepo = new DrizzleFinancialEventRepository(db)
const accountRepo = new DrizzleAccountRepository(db)
```

- [ ] **Step 4: Replace the hardcoded onExtractionCompleted callback**

Replace the existing `onExtractionCompleted` callback with:

```ts
async (documentId, extractorKey, result) => {
	const v = await extractionVersionRepo.create({
		documentId,
		extractorKey,
		extractorVersion: '1',
		modelUsed: process.env.LLM_MODEL_EXTRACTOR ?? null,
		status: result.status as 'ok' | 'partial' | 'needs_review' | 'failed',
		rawOutputJson:
			'data' in result
				? JSON.parse(
						JSON.stringify(result.data, (_k, v) =>
							typeof v === 'bigint' ? v.toString() : v,
						),
					)
				: null,
		confidenceScore: 'confidence' in result ? result.confidence : null,
	})

	// Generic: look up form type, call toEvents(), store
	const formType = getFormType(extractorKey)
	if (formType && (result.status === 'ok' || result.status === 'partial')) {
		const doc = await docRepo.findById(documentId)
		if (!doc) return
		const events = formType.toEvents(
			(result as any).data,
			{
				userId: doc.userId,
				documentId,
				extractionVersionId: v.id,
				jurisdiction: formType.jurisdiction,
			},
		)
		if (events.length > 0) {
			await financialEventRepo.createMany(
				events.map((e) => ({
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
},
```

- [ ] **Step 5: Update AgentService construction**

Replace:
```ts
const agentService = new AgentService({ docRepo, incomeRepo, model: llmModel })
```

With:
```ts
const agentService = new AgentService({ docRepo, financialEventRepo, model: llmModel })
```

- [ ] **Step 6: Remove FinanceService from container (or simplify it)**

Remove `financeService` from the `Container` type and the `_container` object if nothing else uses it. If the liquidity calculator or other code still depends on it, keep it but remove the income/tax repo deps. Check consumers first.

- [ ] **Step 7: Verify typecheck + run all tests**

Run: `pnpm tsc --noEmit && pnpm test`

Fix any type errors. The existing `finance.service.test.ts` will fail — that's expected, handled in Task 9.

- [ ] **Step 8: Commit**

```bash
git add lib/shared/container.ts
git commit -m "feat(container): generic extraction pipeline — no per-form-type branching"
```

---

## Task 9: Update FinanceService + clean up old files

**Files:**
- Modify: `lib/contexts/finance/services/finance.service.ts`
- Modify: `__tests__/lib/contexts/finance/services/finance.service.test.ts`
- Delete: `lib/contexts/finance/repositories/income.repository.ts`
- Delete: `lib/contexts/finance/repositories/income.repository.drizzle.ts`
- Delete: `lib/contexts/finance/repositories/tax.repository.ts`
- Delete: `lib/contexts/finance/repositories/tax.repository.drizzle.ts`
- Delete: `lib/contexts/ingestion/extractors/form-106/extractor.ts`
- Delete: `lib/contexts/ingestion/extractors/form-106/schema.ts`
- Delete: `lib/contexts/ingestion/extractors/form-106/instructions.md`
- Delete: `__tests__/lib/contexts/ingestion/extractors/form-106/extractor.test.ts`

- [ ] **Step 1: Simplify FinanceService**

Replace `lib/contexts/finance/services/finance.service.ts`:

```ts
import type { IFinancialEventRepository } from '../repositories/financial-event.repository'
import type { IAccountRepository } from '../repositories/account.repository'

export class FinanceService {
	constructor(
		private readonly deps: {
			financialEventRepo: IFinancialEventRepository
			accountRepo: IAccountRepository
		},
	) {}

	async getIncomeByYear(userId: string, year: number) {
		return this.deps.financialEventRepo.findByUser(userId, {
			category: 'income',
			year,
		})
	}

	async getTaxSummary(userId: string, year: number) {
		return this.deps.financialEventRepo.findByUser(userId, {
			category: 'tax',
			year,
		})
	}

	async getAllEventsByYear(userId: string, year: number) {
		return this.deps.financialEventRepo.findByUser(userId, { year })
	}
}
```

- [ ] **Step 2: Rewrite the finance service test**

Replace `__tests__/lib/contexts/finance/services/finance.service.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest'
import { FinanceService } from '@/lib/contexts/finance/services/finance.service'

describe('FinanceService', () => {
	it('getIncomeByYear filters by category=income and year', async () => {
		const financialEventRepo = {
			create: vi.fn(),
			createMany: vi.fn(),
			findByUser: vi.fn().mockResolvedValue([
				{
					id: 'e-1',
					category: 'income',
					kind: 'salary',
					amountMinor: 50000000n,
					currency: 'ILS',
					eventDate: '2025-12-31',
				},
			]),
		}
		const accountRepo = { findOrCreate: vi.fn() }

		const service = new FinanceService({ financialEventRepo, accountRepo })
		const result = await service.getIncomeByYear('user-1', 2025)

		expect(financialEventRepo.findByUser).toHaveBeenCalledWith('user-1', {
			category: 'income',
			year: 2025,
		})
		expect(result).toHaveLength(1)
	})

	it('getTaxSummary filters by category=tax and year', async () => {
		const financialEventRepo = {
			create: vi.fn(),
			createMany: vi.fn(),
			findByUser: vi.fn().mockResolvedValue([]),
		}
		const accountRepo = { findOrCreate: vi.fn() }

		const service = new FinanceService({ financialEventRepo, accountRepo })
		await service.getTaxSummary('user-1', 2025)

		expect(financialEventRepo.findByUser).toHaveBeenCalledWith('user-1', {
			category: 'tax',
			year: 2025,
		})
	})
})
```

- [ ] **Step 3: Delete old files**

```bash
rm lib/contexts/finance/repositories/income.repository.ts
rm lib/contexts/finance/repositories/income.repository.drizzle.ts
rm lib/contexts/finance/repositories/tax.repository.ts
rm lib/contexts/finance/repositories/tax.repository.drizzle.ts
rm lib/contexts/ingestion/extractors/form-106/extractor.ts
rm lib/contexts/ingestion/extractors/form-106/schema.ts
rm lib/contexts/ingestion/extractors/form-106/instructions.md
rm __tests__/lib/contexts/ingestion/extractors/form-106/extractor.test.ts
```

- [ ] **Step 4: Fix any remaining import references**

Search for any file still importing from the deleted paths:

```bash
grep -r "income.repository" lib/ --include="*.ts" -l
grep -r "tax.repository" lib/ --include="*.ts" -l
grep -r "extractors/form-106" lib/ --include="*.ts" -l
```

Fix any remaining references.

- [ ] **Step 5: Verify typecheck + all tests pass**

Run: `pnpm tsc --noEmit && pnpm test`

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "refactor: remove per-form repos and extractor, simplify FinanceService"
```

---

## Task 10: Vercel job queue + internal extract route

**Files:**
- Create: `lib/shared/job-queue/vercel.job-queue.ts`
- Create: `app/api/internal/extract/route.ts`
- Modify: `lib/shared/env.ts`
- Modify: `lib/shared/container.ts`

- [ ] **Step 1: Add INTERNAL_API_SECRET to env schema**

In `lib/shared/env.ts`, add to `serverEnvSchema`:

```ts
INTERNAL_API_SECRET: z.string().min(1).default('dev-internal-secret'),
```

- [ ] **Step 2: Create the Vercel job queue**

```ts
// lib/shared/job-queue/vercel.job-queue.ts
import { newId } from '@/lib/shared/types/identifiers'
import type { IJobQueue, Job, JobOpts, JobRef, JobStatus } from './types'
import { logger } from '../telemetry/logger'

export class VercelJobQueue implements IJobQueue {
	private statuses = new Map<string, JobStatus>()

	async enqueue(job: Job, _opts?: JobOpts): Promise<JobRef> {
		const id = newId()
		this.statuses.set(id, { state: 'pending' })

		const baseUrl = process.env.VERCEL_URL
			? `https://${process.env.VERCEL_URL}`
			: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'

		fetch(`${baseUrl}/api/internal/extract`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'x-internal-secret': process.env.INTERNAL_API_SECRET ?? '',
			},
			body: JSON.stringify({ jobId: id, ...job }),
		}).catch((err) => {
			logger.error({ jobId: id, error: String(err) }, 'vercel-job-queue: self-invoke failed')
		})

		return { id }
	}

	async status(ref: JobRef): Promise<JobStatus> {
		return this.statuses.get(ref.id) ?? { state: 'pending' }
	}
}
```

- [ ] **Step 3: Create the internal extract route**

```ts
// app/api/internal/extract/route.ts
import { NextResponse } from 'next/server'
import { getContainer } from '@/lib/shared/container'
import { logger } from '@/lib/shared/telemetry/logger'

export const maxDuration = 300

export async function POST(req: Request) {
	const secret = req.headers.get('x-internal-secret')
	if (secret !== process.env.INTERNAL_API_SECRET) {
		return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
	}

	const body = await req.json()
	const { kind, payload } = body

	if (kind !== 'extract-document') {
		return NextResponse.json({ error: `unknown job kind: ${kind}` }, { status: 400 })
	}

	const container = getContainer()

	try {
		logger.info({ kind, documentId: payload.documentId }, 'internal-extract:start')
		const result = await container.extractionService.processDocument(
			payload.documentId,
			payload.userId,
			payload.hint,
		)
		logger.info({ documentId: payload.documentId, status: result.status }, 'internal-extract:complete')
		return NextResponse.json({ status: result.status })
	} catch (err) {
		logger.error(
			{ documentId: payload.documentId, error: err instanceof Error ? err.message : String(err) },
			'internal-extract:error',
		)
		return NextResponse.json({ error: 'extraction failed' }, { status: 500 })
	}
}
```

- [ ] **Step 4: Add env-based job queue selection in container.ts**

In the job queue section of `container.ts`, replace the `WaitUntilJobQueue` construction with:

```ts
const jobQueue: IJobQueue = process.env.VERCEL
	? new VercelJobQueue()
	: new WaitUntilJobQueue(
			buildJobExecutor({
				'extract-document': async (payload: {
					documentId: string
					userId: string
					hint?: string
				}) => {
					logger.info({ kind: 'extract-document', documentId: payload.documentId }, 'job:start')
					try {
						const result = await extractionService.processDocument(
							payload.documentId,
							payload.userId,
							payload.hint,
						)
						logger.info(
							{ documentId: payload.documentId, status: result.status },
							'job:complete',
						)
					} catch (err) {
						logger.error(
							{ documentId: payload.documentId, error: err instanceof Error ? err.message : String(err) },
							'job:error',
						)
						throw err
					}
				},
			}),
		)
```

Add the import:
```ts
import { VercelJobQueue } from './job-queue/vercel.job-queue'
```

- [ ] **Step 5: Verify typecheck + tests**

Run: `pnpm tsc --noEmit && pnpm test`

- [ ] **Step 6: Commit**

```bash
git add lib/shared/job-queue/vercel.job-queue.ts \
        app/api/internal/extract/route.ts \
        lib/shared/env.ts \
        lib/shared/container.ts
git commit -m "feat(infra): Vercel self-invoke job queue + internal extract endpoint"
```

---

## Task 11: Full test suite pass + typecheck

**Files:** various — fix any remaining breakage

- [ ] **Step 1: Run typecheck**

Run: `pnpm tsc --noEmit`

Fix any errors. Common issues:
- Old imports referencing deleted files
- Container type mismatch after removing `financeService` or changing its shape
- Agent service constructor changes

- [ ] **Step 2: Run full test suite**

Run: `pnpm test`

Fix any failing tests. The extraction service test should still pass (it mocks everything). The agent runtime test should still pass (it mocks `ai`).

- [ ] **Step 3: Commit any fixes**

```bash
git add -A
git commit -m "fix: resolve remaining type errors and test failures after Phase 2 refactor"
```

---

## Task 12: E2E verification

Same as Phase 1 Task 13 — restart dev server, upload a PDF, check `financial_events` table (not `income_events`), test chat.

- [ ] **Step 1: Restart dev server**

```bash
docker exec finance_devcontainer-app-1 sh -c "pkill -f 'next-server' 2>/dev/null; sleep 1"
docker exec -d finance_devcontainer-app-1 sh -c "cd /workspace && nohup pnpm dev >/tmp/next-dev.log 2>&1 &"
until docker exec finance_devcontainer-app-1 sh -c 'grep -qE "Ready in|Error" /tmp/next-dev.log'; do sleep 2; done
```

- [ ] **Step 2: Upload synthetic Form 106 PDF**

```bash
curl -sS -X POST -F file=@__tests__/fixtures/sample.pdf http://localhost:3000/api/v1/upload | jq
```

- [ ] **Step 3: Check financial_events table**

```bash
docker exec -e PGPASSWORD=dev finance_devcontainer-db-1 psql -U dev -d finance \
  -c "SELECT category, kind, amount_minor, counterparty, jurisdiction FROM financial_events ORDER BY created_at DESC LIMIT 10;"
```

Expected: rows with `jurisdiction='IL'`, `category='income'`/`'tax'`, various kinds.

- [ ] **Step 4: Verify old tables are gone**

```bash
docker exec -e PGPASSWORD=dev finance_devcontainer-db-1 psql -U dev -d finance \
  -c "SELECT tablename FROM pg_tables WHERE tablename IN ('income_events','tax_events','fees_events');"
```

Expected: 0 rows.

- [ ] **Step 5: Test chat endpoint**

```bash
curl -sS -X POST http://localhost:3000/api/v1/chat \
  -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"מה היה השכר ברוטו שלי?"}]}' | head -c 500
```

- [ ] **Step 6: Commit if any final fixes needed**

```bash
git commit -am "test(e2e): verify Phase 2 generic extraction pipeline end-to-end"
```

---

## Self-review checklist

**Spec coverage:**
- ✅ `financial_events` unified table — Task 3
- ✅ `FormTypeDefinition` type + registry — Tasks 1, 2
- ✅ Form-106 migrated to form-types/IL/form-106/ with `toEvents()` — Task 5
- ✅ Generic `LLMExtractor` — Task 6
- ✅ Generic `onExtractionCompleted` (no `if` branches) — Task 8
- ✅ `FinancialEventRepository` — Task 4
- ✅ Updated agent `query_events` tool — Task 7
- ✅ Simplified `FinanceService` — Task 9
- ✅ Old files deleted — Task 9
- ✅ Vercel self-invoke job queue — Task 10
- ✅ Internal extract endpoint — Task 10
- ✅ E2E verification — Task 12

**Placeholder scan:** No TBDs, TODOs, or "similar to Task N" references. All code blocks contain complete implementations.

**Type consistency:**
- `FormTypeDefinition.toEvents()` returns `FinancialEventInput[]` (Task 1) — consumed by container (Task 8) which maps to `CreateFinancialEventInput` (Task 3) for `financialEventRepo.createMany()`
- `IFinancialEventRepository.findByUser()` returns `FinancialEvent[]` (Task 4) — consumed by `query-events.ts` (Task 7) and `AgentService` (Task 7)
- `LLMExtractor` implements `IExtractor` (Task 6) — registered in extractor registry (Task 8), used by `ExtractionService` unchanged

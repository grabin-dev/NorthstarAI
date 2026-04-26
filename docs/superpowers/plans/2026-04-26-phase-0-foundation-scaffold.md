# Phase 0 — Foundation Scaffold Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the empty repo into a working scaffold with auth, observability, CI, design tokens, docker-compose local parity, security middleware, and DI container — so Phase 1 can immediately start building features.

**Architecture:** Next.js 15 App Router with TypeScript strict mode. Ports-and-adapters layering with bounded contexts. Composition root wires interfaces to implementations. Storage abstraction layer swaps Vercel services (prod) for docker-compose services (dev). All external dependencies behind interfaces from day 1.

**Tech Stack:** Next.js 15, TypeScript (strict), Drizzle ORM, Postgres 16 + pgvector, Clerk, Biome, lefthook, pnpm, Docker Compose (Postgres, Minio, Mem0, Qdrant), Sentry, PostHog, pino, Upstash Ratelimit, shadcn/ui, Tailwind CSS, next-intl, Heebo + Inter fonts.

**Spec reference:** `docs/superpowers/specs/2026-04-26-finance-platform-design.md` — Sections 3-5, 7.15, 16.8, 17-19, 22 (Phase 0).

**Exit criteria:** `pnpm dev` works; `docker compose up` works; push to main deploys green; Clerk login flow works end-to-end; health check returns 200.

---

## File Map

This is the complete set of files Phase 0 creates. Tasks reference these paths.

```
finance/
├── .github/
│   ├── workflows/ci.yml
│   └── PULL_REQUEST_TEMPLATE.md
├── app/
│   ├── layout.tsx                         # Root layout: Clerk, intl, fonts, theme
│   ├── page.tsx                           # Landing redirect → /overview or /sign-in
│   ├── (auth)/
│   │   ├── sign-in/[[...sign-in]]/page.tsx
│   │   └── sign-up/[[...sign-up]]/page.tsx
│   ├── (app)/
│   │   ├── layout.tsx                     # Authenticated shell: sidebar, header
│   │   └── overview/page.tsx              # Placeholder dashboard
│   └── api/
│       ├── v1/
│       │   ├── health/route.ts
│       │   └── webhooks/clerk/route.ts
│       └── admin/v1/placeholder.ts        # empty, just the dir
├── lib/
│   ├── shared/
│   │   ├── types/
│   │   │   ├── money.ts                   # MoneyMinor, Currency
│   │   │   ├── identifiers.ts             # branded ID types
│   │   │   ├── result.ts                  # ApiResponse envelope
│   │   │   └── events.ts                  # DomainEvent base
│   │   ├── clients/
│   │   │   ├── interfaces.ts              # All I*Client interfaces
│   │   │   ├── blob.client.ts             # IBlobClient + VercelBlobClient + S3CompatBlobClient
│   │   │   ├── llm.client.ts              # ILLMClient + LiteLLMClient
│   │   │   ├── llm-ai-sdk.ts             # AI SDK provider pointed at LiteLLM
│   │   │   └── memory.client.ts           # IMemoryClient + stub impls
│   │   ├── event-bus/
│   │   │   ├── types.ts                   # IEventBus, DomainEvent, EventKind
│   │   │   └── in-memory.event-bus.ts     # InMemoryEventBus
│   │   ├── job-queue/
│   │   │   ├── types.ts                   # IJobQueue, Job, JobRef, JobStatus
│   │   │   └── wait-until.job-queue.ts    # WaitUntilJobQueue
│   │   ├── telemetry/
│   │   │   ├── trace.ts                   # trace_id generation + propagation
│   │   │   ├── logger.ts                  # pino setup with PII scrubber
│   │   │   └── sentry.ts                  # Sentry init
│   │   ├── db/
│   │   │   ├── client.ts                  # Drizzle client factory
│   │   │   └── with-rls.ts               # withRLS wrapper
│   │   ├── env.ts                         # Typed env validation (zod)
│   │   └── container.ts                   # Composition root
│   └── contexts/
│       ├── identity/
│       │   ├── domain/types.ts
│       │   ├── db/schema.ts               # users, households, household_members, personal_profiles, dependents
│       │   ├── repositories/user.repository.ts
│       │   ├── repositories/household.repository.ts
│       │   ├── services/identity.service.ts
│       │   └── contracts.v1.ts
│       ├── ingestion/
│       │   └── contracts.v1.ts            # Interface stubs only
│       ├── finance/
│       │   └── contracts.v1.ts
│       ├── planning/
│       │   └── contracts.v1.ts
│       ├── agent/
│       │   └── contracts.v1.ts
│       ├── notification/
│       │   └── contracts.v1.ts
│       └── usage/
│           ├── db/schema.ts               # usage_events, audit_log, idempotency_cache, job_runs
│           └── contracts.v1.ts
├── components/
│   ├── ds/
│   │   ├── money-amount.tsx
│   │   ├── confidence-badge.tsx
│   │   ├── empty-state.tsx
│   │   ├── error-state.tsx
│   │   └── loading-skeleton.tsx
│   ├── providers.tsx                      # Client providers: Clerk, TanStack Query, PostHog, Theme
│   └── app-shell.tsx                      # Authenticated layout shell
├── design-tokens/
│   ├── colors.ts
│   ├── typography.ts
│   ├── spacing.ts
│   ├── radius.ts
│   ├── shadow.ts
│   └── motion.ts
├── messages/
│   ├── he.json
│   └── en.json
├── middleware.ts                           # Clerk auth + security headers + rate limit + trace_id
├── db/
│   └── migrations/                        # Phase 0: identity + usage tables only
├── docker-compose.yml
├── .env.example
├── .env.local                             # gitignored
├── biome.json
├── lefthook.yml
├── next.config.ts
├── tailwind.config.ts
├── drizzle.config.ts
├── tsconfig.json
├── package.json
├── pnpm-workspace.yaml                    # if needed
├── vercel.json
├── CODEOWNERS
├── README.md
└── __tests__/
    ├── lib/shared/types/money.test.ts
    ├── lib/shared/event-bus/in-memory.event-bus.test.ts
    ├── lib/shared/job-queue/wait-until.job-queue.test.ts
    ├── lib/shared/telemetry/trace.test.ts
    ├── lib/shared/env.test.ts
    ├── lib/shared/db/with-rls.test.ts
    ├── lib/contexts/identity/services/identity.service.test.ts
    ├── api/health.test.ts
    └── middleware.test.ts
```

---

## Task 1: Repo Init — Next.js 15 + TypeScript Strict + pnpm + Biome + lefthook

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `biome.json`, `lefthook.yml`, `.gitignore`, `.env.example`, `pnpm-workspace.yaml`

- [ ] **Step 1: Initialize Next.js project with pnpm**

```bash
cd /Users/grabin/finance
pnpm dlx create-next-app@latest . --typescript --tailwind --eslint=false --app --src-dir=false --import-alias="@/*" --use-pnpm --turbopack
```

Note: We'll replace the ESLint setup with Biome in the next steps. If `create-next-app` asks about existing files, allow overwrite — we only have the spec in `docs/`.

- [ ] **Step 2: Enable TypeScript strict mode**

Open `tsconfig.json` and ensure these compiler options are set:

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "ES2022"],
    "allowJs": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Install and configure Biome (replaces ESLint + Prettier)**

```bash
pnpm add -D @biomejs/biome
pnpm biome init
```

Then replace the generated `biome.json` with:

```json
{
  "$schema": "https://biomejs.dev/schemas/1.9.0/schema.json",
  "organizeImports": { "enabled": true },
  "linter": {
    "enabled": true,
    "rules": {
      "recommended": true,
      "suspicious": {
        "noConsoleLog": "warn"
      },
      "correctness": {
        "noUnusedVariables": "error",
        "noUnusedImports": "error"
      }
    }
  },
  "formatter": {
    "enabled": true,
    "indentStyle": "tab",
    "lineWidth": 100
  },
  "javascript": {
    "formatter": {
      "quoteStyle": "single",
      "semicolons": "asNeeded"
    }
  },
  "files": {
    "ignore": [".next", "node_modules", "*.d.ts", "db/migrations"]
  }
}
```

Remove any ESLint config files that `create-next-app` may have created:

```bash
rm -f .eslintrc.json .eslintrc.js eslint.config.mjs
pnpm remove eslint eslint-config-next 2>/dev/null || true
```

- [ ] **Step 4: Install and configure lefthook**

```bash
pnpm add -D lefthook
```

Create `lefthook.yml`:

```yaml
pre-commit:
  parallel: true
  commands:
    biome-check:
      glob: "*.{ts,tsx,js,jsx,json}"
      run: pnpm biome check --write --staged {staged_files}
      stage_fixed: true
    typecheck:
      run: pnpm tsc --noEmit
    no-console-log:
      glob: "*.{ts,tsx}"
      run: "! grep -rn 'console\\.log' {staged_files}"
    no-only-skip:
      glob: "*.test.{ts,tsx}"
      run: "! grep -rn '\\.only\\|\\.skip' {staged_files}"
    secret-scan:
      run: "! grep -rn 'sk_live\\|sk_test\\|whsec_\\|PRIVATE_KEY' {staged_files}"
```

```bash
pnpm lefthook install
```

- [ ] **Step 5: Create .env.example**

```bash
cat > .env.example << 'ENVEOF'
# Database
DATABASE_URL=postgres://dev:dev@localhost:5432/finance

# Auth (Clerk)
CLERK_SECRET_KEY=sk_test_...
CLERK_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up

# LLM (LiteLLM)
LITELLM_BASE_URL=http://localhost:4000/v1
LITELLM_API_KEY=sk-...
LLM_MODEL_PLANNER=gpt-4o
LLM_MODEL_EXTRACTOR=gpt-4o
LLM_MODEL_VISION=gpt-4o
LLM_MODEL_FAST=gpt-4o-mini
LLM_MODEL_EMBEDDING=text-embedding-3-small

# Memory (Mem0)
MEMORY_DRIVER=mem0_selfhost
MEM0_BASE_URL=http://localhost:8080
MEM0_API_KEY=

# Blob
BLOB_DRIVER=s3
S3_ENDPOINT=http://localhost:9000
S3_ACCESS_KEY_ID=minioadmin
S3_SECRET_ACCESS_KEY=minioadmin
S3_BUCKET=finance
BLOB_READ_WRITE_TOKEN=

# Observability
SENTRY_DSN=
LANGCHAIN_API_KEY=
LANGCHAIN_PROJECT=finance-dev
NEXT_PUBLIC_POSTHOG_KEY=
NEXT_PUBLIC_POSTHOG_HOST=https://eu.i.posthog.com

# Rate limit (Upstash)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# Security
PII_DECRYPT_KEY=dev-only-key-replace-in-prod

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_APP_NAME=Finance Planner
DEFAULT_JURISDICTION=IL
DEFAULT_LOCALE=he-IL
ENVEOF
```

- [ ] **Step 6: Update .gitignore**

Append to the existing `.gitignore`:

```
# env
.env.local
.env.*.local

# next
.next/
out/

# deps
node_modules/

# ide
.idea/
.vscode/
*.swp

# fixtures
fixtures/personal/

# os
.DS_Store

# vercel
.vercel/
```

- [ ] **Step 7: Add scripts to package.json**

Add these scripts (merge with what `create-next-app` generated):

```json
{
  "scripts": {
    "dev": "next dev --turbopack",
    "build": "next build",
    "start": "next start",
    "lint": "biome check .",
    "lint:fix": "biome check --write .",
    "format": "biome format --write .",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate",
    "db:studio": "drizzle-kit studio"
  }
}
```

- [ ] **Step 8: Verify the build works**

```bash
pnpm dev &
sleep 3
curl -s http://localhost:3000 | head -20
kill %1
```

Expected: HTML response from Next.js.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "chore: init Next.js 15 + TS strict + Biome + lefthook + pnpm"
```

---

## Task 2: Install Core Dependencies

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install production dependencies**

```bash
pnpm add @clerk/nextjs drizzle-orm postgres zod @t3-oss/env-nextjs cuid2 pino pino-pretty next-themes next-intl @upstash/ratelimit @upstash/redis
```

- [ ] **Step 2: Install UI dependencies**

```bash
pnpm add @radix-ui/react-slot class-variance-authority clsx tailwind-merge lucide-react sonner
```

- [ ] **Step 3: Install dev dependencies**

```bash
pnpm add -D drizzle-kit vitest @vitejs/plugin-react @testing-library/react @testing-library/jest-dom jsdom @types/node
```

- [ ] **Step 4: Configure Vitest**

Create `vitest.config.ts`:

```ts
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
	plugins: [react()],
	test: {
		environment: 'jsdom',
		globals: true,
		setupFiles: ['./__tests__/setup.ts'],
		include: ['__tests__/**/*.test.{ts,tsx}'],
	},
	resolve: {
		alias: {
			'@': resolve(__dirname, '.'),
		},
	},
})
```

Create `__tests__/setup.ts`:

```ts
import '@testing-library/jest-dom/vitest'
```

- [ ] **Step 5: Verify test runner works**

Create `__tests__/smoke.test.ts`:

```ts
import { describe, expect, it } from 'vitest'

describe('smoke', () => {
	it('runs', () => {
		expect(1 + 1).toBe(2)
	})
})
```

```bash
pnpm test
```

Expected: 1 test passes.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: install core dependencies + configure Vitest"
```

---

## Task 3: Typed Environment Validation

**Files:**
- Create: `lib/shared/env.ts`
- Test: `__tests__/lib/shared/env.test.ts`

- [ ] **Step 1: Write the env validation test**

```ts
// __tests__/lib/shared/env.test.ts
import { describe, expect, it } from 'vitest'

describe('env schema', () => {
	it('exports a zod schema that validates required server vars', async () => {
		const { serverEnvSchema } = await import('@/lib/shared/env')
		const result = serverEnvSchema.safeParse({
			DATABASE_URL: 'postgres://dev:dev@localhost:5432/finance',
			CLERK_SECRET_KEY: 'sk_test_123',
			CLERK_WEBHOOK_SECRET: 'whsec_123',
			NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_123',
			LITELLM_BASE_URL: 'http://localhost:4000/v1',
			LITELLM_API_KEY: 'sk-test',
			LLM_MODEL_PLANNER: 'gpt-4o',
			LLM_MODEL_EXTRACTOR: 'gpt-4o',
			LLM_MODEL_VISION: 'gpt-4o',
			LLM_MODEL_FAST: 'gpt-4o-mini',
			LLM_MODEL_EMBEDDING: 'text-embedding-3-small',
			BLOB_DRIVER: 's3',
			MEMORY_DRIVER: 'mem0_selfhost',
			DEFAULT_JURISDICTION: 'IL',
			DEFAULT_LOCALE: 'he-IL',
		})
		expect(result.success).toBe(true)
	})

	it('rejects missing required vars', async () => {
		const { serverEnvSchema } = await import('@/lib/shared/env')
		const result = serverEnvSchema.safeParse({})
		expect(result.success).toBe(false)
	})

	it('validates BLOB_DRIVER enum', async () => {
		const { serverEnvSchema } = await import('@/lib/shared/env')
		const base = {
			DATABASE_URL: 'postgres://x',
			CLERK_SECRET_KEY: 'sk_test_x',
			CLERK_WEBHOOK_SECRET: 'whsec_x',
			NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_x',
			LITELLM_BASE_URL: 'http://x',
			LITELLM_API_KEY: 'x',
			LLM_MODEL_PLANNER: 'gpt-4o',
			LLM_MODEL_EXTRACTOR: 'gpt-4o',
			LLM_MODEL_VISION: 'gpt-4o',
			LLM_MODEL_FAST: 'gpt-4o-mini',
			LLM_MODEL_EMBEDDING: 'text-embedding-3-small',
			MEMORY_DRIVER: 'mem0_selfhost',
			DEFAULT_JURISDICTION: 'IL',
			DEFAULT_LOCALE: 'he-IL',
		}
		expect(serverEnvSchema.safeParse({ ...base, BLOB_DRIVER: 'vercel' }).success).toBe(true)
		expect(serverEnvSchema.safeParse({ ...base, BLOB_DRIVER: 's3' }).success).toBe(true)
		expect(serverEnvSchema.safeParse({ ...base, BLOB_DRIVER: 'gcs' }).success).toBe(false)
	})
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
pnpm test __tests__/lib/shared/env.test.ts
```

Expected: FAIL — `@/lib/shared/env` doesn't exist.

- [ ] **Step 3: Implement env.ts**

```ts
// lib/shared/env.ts
import { z } from 'zod'

export const serverEnvSchema = z.object({
	// Database
	DATABASE_URL: z.string().min(1),
	DATABASE_POOL_SIZE: z.coerce.number().int().positive().default(20),

	// Auth (Clerk)
	CLERK_SECRET_KEY: z.string().min(1),
	CLERK_WEBHOOK_SECRET: z.string().min(1),
	NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().min(1),

	// LLM (LiteLLM)
	LITELLM_BASE_URL: z.string().url(),
	LITELLM_API_KEY: z.string().min(1),
	LLM_MODEL_PLANNER: z.string().min(1),
	LLM_MODEL_EXTRACTOR: z.string().min(1),
	LLM_MODEL_VISION: z.string().min(1),
	LLM_MODEL_FAST: z.string().min(1),
	LLM_MODEL_EMBEDDING: z.string().min(1),

	// Memory
	MEMORY_DRIVER: z.enum(['mem0_cloud', 'mem0_selfhost']),
	MEM0_API_KEY: z.string().optional(),
	MEM0_BASE_URL: z.string().optional(),

	// Blob
	BLOB_DRIVER: z.enum(['vercel', 's3']),
	BLOB_READ_WRITE_TOKEN: z.string().optional(),
	S3_ENDPOINT: z.string().optional(),
	S3_ACCESS_KEY_ID: z.string().optional(),
	S3_SECRET_ACCESS_KEY: z.string().optional(),
	S3_BUCKET: z.string().default('finance'),

	// Observability
	SENTRY_DSN: z.string().optional(),
	LANGCHAIN_API_KEY: z.string().optional(),
	LANGCHAIN_PROJECT: z.string().default('finance-dev'),
	NEXT_PUBLIC_POSTHOG_KEY: z.string().optional(),
	NEXT_PUBLIC_POSTHOG_HOST: z.string().optional(),

	// Rate limit
	UPSTASH_REDIS_REST_URL: z.string().optional(),
	UPSTASH_REDIS_REST_TOKEN: z.string().optional(),

	// Security
	PII_DECRYPT_KEY: z.string().min(1).default('dev-only-key-replace-in-prod'),

	// App
	NEXT_PUBLIC_APP_URL: z.string().default('http://localhost:3000'),
	NEXT_PUBLIC_APP_NAME: z.string().default('Finance Planner'),
	DEFAULT_JURISDICTION: z.enum(['IL', 'US', 'UK', 'CA']).default('IL'),
	DEFAULT_LOCALE: z.string().default('he-IL'),
})

export type ServerEnv = z.infer<typeof serverEnvSchema>

let _env: ServerEnv | undefined

export function getEnv(): ServerEnv {
	if (_env) return _env
	_env = serverEnvSchema.parse(process.env)
	return _env
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
pnpm test __tests__/lib/shared/env.test.ts
```

Expected: 3 tests pass.

- [ ] **Step 5: Commit**

```bash
git add lib/shared/env.ts __tests__/lib/shared/env.test.ts
git commit -m "feat: typed environment validation with zod schema"
```

---

## Task 4: Shared Domain Types — Money, Identifiers, Result Envelope, Events

**Files:**
- Create: `lib/shared/types/money.ts`, `lib/shared/types/identifiers.ts`, `lib/shared/types/result.ts`, `lib/shared/types/events.ts`, `lib/shared/types/index.ts`
- Test: `__tests__/lib/shared/types/money.test.ts`

- [ ] **Step 1: Write money type tests**

```ts
// __tests__/lib/shared/types/money.test.ts
import { describe, expect, it } from 'vitest'

describe('MoneyMinor', () => {
	it('creates from minor units', async () => {
		const { moneyMinor } = await import('@/lib/shared/types/money')
		const m = moneyMinor(123456n, 'ILS')
		expect(m.amountMinor).toBe(123456n)
		expect(m.currency).toBe('ILS')
	})

	it('formats ILS correctly', async () => {
		const { moneyMinor, formatMoney } = await import('@/lib/shared/types/money')
		const m = moneyMinor(123456n, 'ILS')
		expect(formatMoney(m, 'he-IL')).toBe('₪1,234.56')
	})

	it('formats USD correctly', async () => {
		const { moneyMinor, formatMoney } = await import('@/lib/shared/types/money')
		const m = moneyMinor(99900n, 'USD')
		expect(formatMoney(m, 'en')).toBe('$999.00')
	})

	it('adds two amounts of same currency', async () => {
		const { moneyMinor, addMoney } = await import('@/lib/shared/types/money')
		const a = moneyMinor(100n, 'ILS')
		const b = moneyMinor(200n, 'ILS')
		expect(addMoney(a, b).amountMinor).toBe(300n)
	})

	it('throws on adding different currencies', async () => {
		const { moneyMinor, addMoney } = await import('@/lib/shared/types/money')
		const a = moneyMinor(100n, 'ILS')
		const b = moneyMinor(200n, 'USD')
		expect(() => addMoney(a, b)).toThrow('Currency mismatch')
	})

	it('validates via zod schema with coercion from string', async () => {
		const { MoneyMinorSchema } = await import('@/lib/shared/types/money')
		const result = MoneyMinorSchema.safeParse({ amountMinor: '123456', currency: 'ILS' })
		expect(result.success).toBe(true)
		if (result.success) {
			expect(result.data.amountMinor).toBe(123456n)
		}
	})
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
pnpm test __tests__/lib/shared/types/money.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implement money.ts**

```ts
// lib/shared/types/money.ts
import { z } from 'zod'

export const CurrencySchema = z.enum(['ILS', 'USD', 'EUR', 'GBP', 'CAD'])
export type Currency = z.infer<typeof CurrencySchema>

export const MoneyMinorSchema = z.object({
	amountMinor: z.coerce.bigint(),
	currency: CurrencySchema,
})

export type MoneyMinor = z.infer<typeof MoneyMinorSchema>

export function moneyMinor(amountMinor: bigint, currency: Currency): MoneyMinor {
	return { amountMinor, currency }
}

export function addMoney(a: MoneyMinor, b: MoneyMinor): MoneyMinor {
	if (a.currency !== b.currency) {
		throw new Error(`Currency mismatch: ${a.currency} vs ${b.currency}`)
	}
	return { amountMinor: a.amountMinor + b.amountMinor, currency: a.currency }
}

export function subtractMoney(a: MoneyMinor, b: MoneyMinor): MoneyMinor {
	if (a.currency !== b.currency) {
		throw new Error(`Currency mismatch: ${a.currency} vs ${b.currency}`)
	}
	return { amountMinor: a.amountMinor - b.amountMinor, currency: a.currency }
}

const CURRENCY_SYMBOLS: Record<Currency, string> = {
	ILS: '₪',
	USD: '$',
	EUR: '€',
	GBP: '£',
	CAD: 'CA$',
}

export function formatMoney(m: MoneyMinor, locale: string): string {
	const major = Number(m.amountMinor) / 100
	const symbol = CURRENCY_SYMBOLS[m.currency]
	const formatted = new Intl.NumberFormat(locale === 'he-IL' ? 'he-IL' : 'en-US', {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	}).format(major)
	return `${symbol}${formatted}`
}
```

- [ ] **Step 4: Implement identifiers.ts, result.ts, events.ts, index.ts**

```ts
// lib/shared/types/identifiers.ts
import { createId } from '@paralleldrive/cuid2'

export type UserId = string & { readonly __brand: 'UserId' }
export type HouseholdId = string & { readonly __brand: 'HouseholdId' }
export type DocumentId = string & { readonly __brand: 'DocumentId' }
export type AccountId = string & { readonly __brand: 'AccountId' }
export type ConversationId = string & { readonly __brand: 'ConversationId' }
export type TraceId = string & { readonly __brand: 'TraceId' }

export function newId(): string {
	return createId()
}
```

Install cuid2:

```bash
pnpm add @paralleldrive/cuid2
```

```ts
// lib/shared/types/result.ts
import { z } from 'zod'

export const ErrorCodeSchema = z.enum([
	'VALIDATION_ERROR',
	'UNAUTHORIZED',
	'FORBIDDEN',
	'NOT_FOUND',
	'CONFLICT',
	'RATE_LIMITED',
	'UPSTREAM_UNAVAILABLE',
	'EXTRACTION_FAILED',
	'INTERNAL',
])

export type ErrorCode = z.infer<typeof ErrorCodeSchema>

export type ApiError = {
	code: ErrorCode
	message: string
	details?: unknown[]
	retry_after_ms?: number | null
}

export type ApiResponse<T> = {
	data: T | null
	error: ApiError | null
	metadata: {
		request_id: string
		timestamp: string
		version: string
	}
}

export function okResponse<T>(data: T, requestId: string): ApiResponse<T> {
	return {
		data,
		error: null,
		metadata: {
			request_id: requestId,
			timestamp: new Date().toISOString(),
			version: 'v1',
		},
	}
}

export function errorResponse(error: ApiError, requestId: string): ApiResponse<never> {
	return {
		data: null,
		error,
		metadata: {
			request_id: requestId,
			timestamp: new Date().toISOString(),
			version: 'v1',
		},
	}
}
```

```ts
// lib/shared/types/events.ts
export type DomainEvent<K extends string = string, P = unknown> = {
	kind: K
	occurredAt: Date
	payload: P
	traceId?: string
}

export type EventKind =
	| 'DocumentIngested'
	| 'DocumentClassified'
	| 'ExtractionCompleted'
	| 'ExtractionFailed'
	| 'LiquidityRecomputed'
	| 'AnomalyDetected'
	| 'AlertCreated'
	| 'ExpectedFormOverdue'
	| 'UserOnboarded'
	| 'ProfileUpdated'
	| 'MarketPriceUpdated'
	| 'FxRateUpdated'
```

```ts
// lib/shared/types/index.ts
export * from './money'
export * from './identifiers'
export * from './result'
export * from './events'
```

- [ ] **Step 5: Run tests**

```bash
pnpm test __tests__/lib/shared/types/money.test.ts
```

Expected: All pass.

- [ ] **Step 6: Commit**

```bash
git add lib/shared/types/ __tests__/lib/shared/types/
git commit -m "feat: shared domain types — Money, identifiers, result envelope, events"
```

---

## Task 5: Telemetry — trace_id, pino Logger, Sentry Init

**Files:**
- Create: `lib/shared/telemetry/trace.ts`, `lib/shared/telemetry/logger.ts`, `lib/shared/telemetry/sentry.ts`, `lib/shared/telemetry/index.ts`
- Test: `__tests__/lib/shared/telemetry/trace.test.ts`

- [ ] **Step 1: Write trace_id tests**

```ts
// __tests__/lib/shared/telemetry/trace.test.ts
import { describe, expect, it } from 'vitest'
import { generateTraceId, isValidTraceId } from '@/lib/shared/telemetry/trace'

describe('trace', () => {
	it('generates a cuid2 trace ID', () => {
		const id = generateTraceId()
		expect(typeof id).toBe('string')
		expect(id.length).toBeGreaterThan(10)
	})

	it('generates unique IDs', () => {
		const ids = new Set(Array.from({ length: 100 }, () => generateTraceId()))
		expect(ids.size).toBe(100)
	})

	it('validates trace IDs', () => {
		const id = generateTraceId()
		expect(isValidTraceId(id)).toBe(true)
		expect(isValidTraceId('')).toBe(false)
		expect(isValidTraceId('x')).toBe(false)
	})
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
pnpm test __tests__/lib/shared/telemetry/trace.test.ts
```

- [ ] **Step 3: Implement trace.ts**

```ts
// lib/shared/telemetry/trace.ts
import { createId, isCuid } from '@paralleldrive/cuid2'

export function generateTraceId(): string {
	return createId()
}

export function isValidTraceId(id: string): boolean {
	return isCuid(id)
}
```

- [ ] **Step 4: Implement logger.ts**

```bash
pnpm add pino pino-pretty
```

```ts
// lib/shared/telemetry/logger.ts
import pino from 'pino'

const PII_PATTERNS = [
	/\b\d{9}\b/g, // Israeli ID (9 digits)
	/\b\d{8,12}\b/g, // Bank account numbers (heuristic)
	/\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/g, // Card numbers
]

function scrubPii(value: string): string {
	let scrubbed = value
	for (const pattern of PII_PATTERNS) {
		scrubbed = scrubbed.replace(pattern, '<REDACTED>')
	}
	return scrubbed
}

export const logger = pino({
	level: process.env.LOG_LEVEL ?? 'info',
	serializers: {
		msg: (msg: string) => (typeof msg === 'string' ? scrubPii(msg) : msg),
	},
	transport:
		process.env.NODE_ENV === 'development'
			? { target: 'pino-pretty', options: { colorize: true } }
			: undefined,
})

export function createChildLogger(bindings: Record<string, unknown>) {
	return logger.child(bindings)
}
```

- [ ] **Step 5: Implement sentry.ts**

```bash
pnpm add @sentry/nextjs
```

```ts
// lib/shared/telemetry/sentry.ts
import * as Sentry from '@sentry/nextjs'

let initialized = false

export function initSentry() {
	if (initialized) return
	const dsn = process.env.SENTRY_DSN
	if (!dsn) return

	Sentry.init({
		dsn,
		tracesSampleRate: 0.1,
		environment: process.env.NODE_ENV,
		beforeSend(event) {
			// Strip PII from breadcrumbs and request bodies
			if (event.request?.data) {
				event.request.data = '<scrubbed>'
			}
			if (event.request?.cookies) {
				event.request.cookies = {}
			}
			return event
		},
	})
	initialized = true
}

export { Sentry }
```

```ts
// lib/shared/telemetry/index.ts
export * from './trace'
export * from './logger'
export { initSentry, Sentry } from './sentry'
```

- [ ] **Step 6: Run tests**

```bash
pnpm test __tests__/lib/shared/telemetry/trace.test.ts
```

Expected: All pass.

- [ ] **Step 7: Commit**

```bash
git add lib/shared/telemetry/ __tests__/lib/shared/telemetry/
git commit -m "feat: telemetry — trace_id generation, pino logger with PII scrubbing, Sentry init"
```

---

## Task 6: Event Bus + Job Queue Abstractions

**Files:**
- Create: `lib/shared/event-bus/types.ts`, `lib/shared/event-bus/in-memory.event-bus.ts`, `lib/shared/job-queue/types.ts`, `lib/shared/job-queue/wait-until.job-queue.ts`
- Test: `__tests__/lib/shared/event-bus/in-memory.event-bus.test.ts`, `__tests__/lib/shared/job-queue/wait-until.job-queue.test.ts`

- [ ] **Step 1: Write event bus tests**

```ts
// __tests__/lib/shared/event-bus/in-memory.event-bus.test.ts
import { describe, expect, it, vi } from 'vitest'

describe('InMemoryEventBus', () => {
	it('delivers published events to subscribers', async () => {
		const { InMemoryEventBus } = await import('@/lib/shared/event-bus/in-memory.event-bus')
		const bus = new InMemoryEventBus()
		const handler = vi.fn()

		bus.subscribe('DocumentIngested', handler)
		await bus.publish({
			kind: 'DocumentIngested',
			occurredAt: new Date(),
			payload: { documentId: 'doc-1', sha256: 'abc', userId: 'u-1', source: 'web' },
		})

		expect(handler).toHaveBeenCalledTimes(1)
		expect(handler.mock.calls[0][0].payload.documentId).toBe('doc-1')
	})

	it('does not deliver to unsubscribed handlers', async () => {
		const { InMemoryEventBus } = await import('@/lib/shared/event-bus/in-memory.event-bus')
		const bus = new InMemoryEventBus()
		const handler = vi.fn()

		const sub = bus.subscribe('DocumentIngested', handler)
		sub[Symbol.dispose]()

		await bus.publish({
			kind: 'DocumentIngested',
			occurredAt: new Date(),
			payload: { documentId: 'doc-1', sha256: 'abc', userId: 'u-1', source: 'web' },
		})

		expect(handler).not.toHaveBeenCalled()
	})

	it('supports multiple subscribers for same event', async () => {
		const { InMemoryEventBus } = await import('@/lib/shared/event-bus/in-memory.event-bus')
		const bus = new InMemoryEventBus()
		const h1 = vi.fn()
		const h2 = vi.fn()

		bus.subscribe('ExtractionCompleted', h1)
		bus.subscribe('ExtractionCompleted', h2)

		await bus.publish({
			kind: 'ExtractionCompleted',
			occurredAt: new Date(),
			payload: { extractionVersionId: 'ev-1', documentId: 'doc-1', status: 'ok' },
		})

		expect(h1).toHaveBeenCalledTimes(1)
		expect(h2).toHaveBeenCalledTimes(1)
	})
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
pnpm test __tests__/lib/shared/event-bus/in-memory.event-bus.test.ts
```

- [ ] **Step 3: Implement event bus**

```ts
// lib/shared/event-bus/types.ts
import type { DomainEvent, EventKind } from '@/lib/shared/types/events'

export type EventHandler<K extends EventKind = EventKind> = (
	event: DomainEvent<K>
) => Promise<void>

export interface IEventBus {
	publish(event: DomainEvent): Promise<void>
	subscribe<K extends EventKind>(kind: K, handler: EventHandler<K>): Disposable
}
```

```ts
// lib/shared/event-bus/in-memory.event-bus.ts
import type { DomainEvent, EventKind } from '@/lib/shared/types/events'
import type { EventHandler, IEventBus } from './types'

export class InMemoryEventBus implements IEventBus {
	private handlers = new Map<EventKind, Set<EventHandler>>()

	subscribe<K extends EventKind>(kind: K, handler: EventHandler<K>): Disposable {
		if (!this.handlers.has(kind)) {
			this.handlers.set(kind, new Set())
		}
		const set = this.handlers.get(kind)!
		set.add(handler as EventHandler)

		return {
			[Symbol.dispose]: () => {
				set.delete(handler as EventHandler)
			},
		}
	}

	async publish(event: DomainEvent): Promise<void> {
		const handlers = this.handlers.get(event.kind as EventKind)
		if (!handlers) return
		await Promise.all([...handlers].map((h) => h(event)))
	}
}
```

- [ ] **Step 4: Run event bus tests**

```bash
pnpm test __tests__/lib/shared/event-bus/in-memory.event-bus.test.ts
```

Expected: All pass.

- [ ] **Step 5: Write job queue tests**

```ts
// __tests__/lib/shared/job-queue/wait-until.job-queue.test.ts
import { describe, expect, it, vi } from 'vitest'

describe('WaitUntilJobQueue', () => {
	it('enqueues and executes a job', async () => {
		const { WaitUntilJobQueue } = await import('@/lib/shared/job-queue/wait-until.job-queue')
		const executor = vi.fn().mockResolvedValue(undefined)
		const queue = new WaitUntilJobQueue(executor)

		const ref = await queue.enqueue({ kind: 'extraction', payload: { docId: '1' } })
		expect(ref.id).toBeTruthy()

		// Wait for async execution
		await new Promise((r) => setTimeout(r, 10))
		expect(executor).toHaveBeenCalledTimes(1)
		expect(executor.mock.calls[0][0].kind).toBe('extraction')
	})

	it('tracks job status', async () => {
		const { WaitUntilJobQueue } = await import('@/lib/shared/job-queue/wait-until.job-queue')
		const executor = vi.fn().mockResolvedValue(undefined)
		const queue = new WaitUntilJobQueue(executor)

		const ref = await queue.enqueue({ kind: 'extraction', payload: {} })
		await new Promise((r) => setTimeout(r, 10))

		const status = await queue.status(ref)
		expect(status.state).toBe('completed')
	})

	it('records failed jobs', async () => {
		const { WaitUntilJobQueue } = await import('@/lib/shared/job-queue/wait-until.job-queue')
		const executor = vi.fn().mockRejectedValue(new Error('boom'))
		const queue = new WaitUntilJobQueue(executor)

		const ref = await queue.enqueue({ kind: 'extraction', payload: {} })
		await new Promise((r) => setTimeout(r, 10))

		const status = await queue.status(ref)
		expect(status.state).toBe('failed')
		expect(status.error).toBe('boom')
	})
})
```

- [ ] **Step 6: Implement job queue**

```ts
// lib/shared/job-queue/types.ts
export type Job<K extends string = string, P = unknown> = {
	kind: K
	payload: P
}

export type JobRef = {
	id: string
}

export type JobStatus = {
	state: 'pending' | 'running' | 'completed' | 'failed'
	error?: string
	startedAt?: Date
	finishedAt?: Date
}

export type JobOpts = {
	delayMs?: number
}

export type JobExecutor = (job: Job) => Promise<void>

export interface IJobQueue {
	enqueue(job: Job, opts?: JobOpts): Promise<JobRef>
	status(ref: JobRef): Promise<JobStatus>
}
```

```ts
// lib/shared/job-queue/wait-until.job-queue.ts
import { newId } from '@/lib/shared/types/identifiers'
import type { IJobQueue, Job, JobExecutor, JobOpts, JobRef, JobStatus } from './types'

export class WaitUntilJobQueue implements IJobQueue {
	private statuses = new Map<string, JobStatus>()

	constructor(private executor: JobExecutor) {}

	async enqueue(job: Job, _opts?: JobOpts): Promise<JobRef> {
		const id = newId()
		this.statuses.set(id, { state: 'pending', startedAt: new Date() })

		// Fire and forget — in Vercel, this would use waitUntil()
		const promise = (async () => {
			this.statuses.set(id, { state: 'running', startedAt: new Date() })
			try {
				await this.executor(job)
				this.statuses.set(id, { state: 'completed', finishedAt: new Date() })
			} catch (err) {
				this.statuses.set(id, {
					state: 'failed',
					error: err instanceof Error ? err.message : String(err),
					finishedAt: new Date(),
				})
			}
		})()

		// Don't await — but keep the reference for in-process tracking
		void promise

		return { id }
	}

	async status(ref: JobRef): Promise<JobStatus> {
		return this.statuses.get(ref.id) ?? { state: 'pending' }
	}
}
```

- [ ] **Step 7: Run all tests**

```bash
pnpm test __tests__/lib/shared/event-bus/ __tests__/lib/shared/job-queue/
```

Expected: All pass.

- [ ] **Step 8: Commit**

```bash
git add lib/shared/event-bus/ lib/shared/job-queue/ __tests__/lib/shared/event-bus/ __tests__/lib/shared/job-queue/
git commit -m "feat: event bus (in-memory) + job queue (wait-until) abstractions"
```

---

## Task 7: Database Client + RLS Wrapper + Drizzle Config

**Files:**
- Create: `lib/shared/db/client.ts`, `lib/shared/db/with-rls.ts`, `drizzle.config.ts`
- Test: `__tests__/lib/shared/db/with-rls.test.ts`

- [ ] **Step 1: Install Drizzle + Postgres driver**

```bash
pnpm add drizzle-orm postgres
pnpm add -D drizzle-kit
```

- [ ] **Step 2: Write withRLS unit test (mocked)**

```ts
// __tests__/lib/shared/db/with-rls.test.ts
import { describe, expect, it, vi } from 'vitest'

describe('withRLS', () => {
	it('sets app.user_id before running the callback', async () => {
		const { createRLSWrapper } = await import('@/lib/shared/db/with-rls')

		const queries: string[] = []
		const mockClient = {
			query: vi.fn().mockImplementation((sql: string) => {
				queries.push(sql)
				return Promise.resolve({ rows: [] })
			}),
		}
		const mockPool = {
			connect: vi.fn().mockResolvedValue({
				...mockClient,
				release: vi.fn(),
			}),
		}

		const withRLS = createRLSWrapper(mockPool as any)
		const result = await withRLS('user-123', async () => 'ok')

		expect(result).toBe('ok')
		expect(queries[0]).toContain("set_config('app.user_id'")
	})

	it('releases the connection even on error', async () => {
		const { createRLSWrapper } = await import('@/lib/shared/db/with-rls')

		const release = vi.fn()
		const mockPool = {
			connect: vi.fn().mockResolvedValue({
				query: vi.fn().mockResolvedValue({ rows: [] }),
				release,
			}),
		}

		const withRLS = createRLSWrapper(mockPool as any)

		await expect(
			withRLS('user-123', async () => {
				throw new Error('service error')
			})
		).rejects.toThrow('service error')

		expect(release).toHaveBeenCalledTimes(1)
	})
})
```

- [ ] **Step 3: Run test to verify it fails**

```bash
pnpm test __tests__/lib/shared/db/with-rls.test.ts
```

- [ ] **Step 4: Implement db/client.ts and db/with-rls.ts**

```ts
// lib/shared/db/client.ts
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'

let _sql: ReturnType<typeof postgres> | undefined

export function getPostgresClient(databaseUrl: string) {
	if (_sql) return _sql
	_sql = postgres(databaseUrl, { max: 20 })
	return _sql
}

export function getDrizzle(databaseUrl: string) {
	const sql = getPostgresClient(databaseUrl)
	return drizzle(sql)
}

export type DrizzleClient = ReturnType<typeof drizzle>
```

```ts
// lib/shared/db/with-rls.ts
import type { Pool, PoolClient } from 'postgres'

export type WithRLSFn = <T>(userId: string, fn: (client: PoolClient) => Promise<T>) => Promise<T>

export function createRLSWrapper(pool: { connect: () => Promise<PoolClient & { release: () => void }> }): WithRLSFn {
	return async <T>(userId: string, fn: (client: PoolClient) => Promise<T>): Promise<T> => {
		const client = await pool.connect()
		try {
			await client.query("SELECT set_config('app.user_id', $1, true)", [userId])
			return await fn(client as PoolClient)
		} finally {
			client.release()
		}
	}
}

export const SYSTEM_USER_ID = '00000000-0000-0000-0000-000000000000'
```

- [ ] **Step 5: Create drizzle.config.ts**

```ts
// drizzle.config.ts
import { defineConfig } from 'drizzle-kit'

export default defineConfig({
	schema: './lib/contexts/*/db/schema.ts',
	out: './db/migrations',
	dialect: 'postgresql',
	dbCredentials: {
		url: process.env.DATABASE_URL!,
	},
})
```

- [ ] **Step 6: Run tests**

```bash
pnpm test __tests__/lib/shared/db/with-rls.test.ts
```

Expected: All pass.

- [ ] **Step 7: Commit**

```bash
git add lib/shared/db/ drizzle.config.ts __tests__/lib/shared/db/
git commit -m "feat: Drizzle client + RLS wrapper + config"
```

---

## Task 8: Identity Context — Schema + Repository + Service

**Files:**
- Create: `lib/contexts/identity/db/schema.ts`, `lib/contexts/identity/domain/types.ts`, `lib/contexts/identity/repositories/user.repository.ts`, `lib/contexts/identity/repositories/household.repository.ts`, `lib/contexts/identity/services/identity.service.ts`, `lib/contexts/identity/contracts.v1.ts`
- Test: `__tests__/lib/contexts/identity/services/identity.service.test.ts`

- [ ] **Step 1: Create identity domain types**

```ts
// lib/contexts/identity/domain/types.ts
import { z } from 'zod'

export const JurisdictionSchema = z.enum(['IL', 'US', 'UK', 'CA'])
export type Jurisdiction = z.infer<typeof JurisdictionSchema>

export const UserRoleSchema = z.enum(['user', 'admin'])
export type UserRole = z.infer<typeof UserRoleSchema>

export const MaritalStatusSchema = z.enum(['single', 'married', 'divorced', 'widowed', 'partnered'])
export type MaritalStatus = z.infer<typeof MaritalStatusSchema>

export const HouseholdRoleSchema = z.enum(['primary', 'spouse', 'dependent_viewer'])
export type HouseholdRole = z.infer<typeof HouseholdRoleSchema>

export type User = {
	id: string
	clerkUserId: string
	email: string
	tgUserId: string | null
	locale: string
	jurisdiction: Jurisdiction
	role: UserRole
	onboardingState: Record<string, unknown>
	createdAt: Date
	deletedAt: Date | null
}

export type CreateUserInput = {
	clerkUserId: string
	email: string
	locale?: string
	jurisdiction?: Jurisdiction
}

export type Household = {
	id: string
	name: string
	defaultCurrency: string
	defaultJurisdiction: Jurisdiction
	createdAt: Date
}
```

- [ ] **Step 2: Create identity Drizzle schema**

```ts
// lib/contexts/identity/db/schema.ts
import { jsonb, pgTable, text, timestamp, uuid, boolean, date } from 'drizzle-orm/pg-core'

export const users = pgTable('users', {
	id: uuid('id').primaryKey().defaultRandom(),
	clerkUserId: text('clerk_user_id').unique().notNull(),
	email: text('email').unique().notNull(),
	tgUserId: text('tg_user_id').unique(),
	locale: text('locale').notNull().default('he-IL'),
	jurisdiction: text('jurisdiction').notNull().default('IL'),
	role: text('role').notNull().default('user'),
	onboardingState: jsonb('onboarding_state').notNull().default({}),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	deletedAt: timestamp('deleted_at', { withTimezone: true }),
})

export const households = pgTable('households', {
	id: uuid('id').primaryKey().defaultRandom(),
	name: text('name').notNull(),
	defaultCurrency: text('default_currency').notNull().default('ILS'),
	defaultJurisdiction: text('default_jurisdiction').notNull().default('IL'),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const householdMembers = pgTable('household_members', {
	id: uuid('id').primaryKey().defaultRandom(),
	householdId: uuid('household_id').notNull().references(() => households.id),
	userId: uuid('user_id').notNull().references(() => users.id),
	role: text('role').notNull(),
	dataSharingPolicy: jsonb('data_sharing_policy'),
	joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
	invitedByUserId: uuid('invited_by_user_id'),
	inviteAcceptedAt: timestamp('invite_accepted_at', { withTimezone: true }),
})

export const personalProfiles = pgTable('personal_profiles', {
	userId: uuid('user_id').primaryKey().references(() => users.id),
	fullNameHe: text('full_name_he').notNull().default(''),
	fullNameEn: text('full_name_en').notNull().default(''),
	idNumberEncrypted: text('id_number_encrypted'), // bytea in practice; string for now
	birthDate: date('birth_date'),
	residency: text('residency').default('IL'),
	maritalStatus: text('marital_status').default('single'),
	marriageDate: date('marriage_date'),
	spouseUserId: uuid('spouse_user_id'),
	soleEarner: boolean('sole_earner').notNull().default(false),
	newImmigrantDate: date('new_immigrant_date'),
	militaryVeteran: boolean('military_veteran').notNull().default(false),
	disabilityStatus: text('disability_status'),
	singleParent: boolean('single_parent').notNull().default(false),
})

export const dependents = pgTable('dependents', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id),
	firstName: text('first_name').notNull(),
	birthDate: date('birth_date').notNull(),
	hasDisability: boolean('has_disability').notNull().default(false),
	livesWithUser: boolean('lives_with_user').notNull().default(true),
})
```

- [ ] **Step 3: Write identity service test (with fakes)**

```ts
// __tests__/lib/contexts/identity/services/identity.service.test.ts
import { describe, expect, it } from 'vitest'
import { IdentityService } from '@/lib/contexts/identity/services/identity.service'
import type { CreateUserInput, User, Household } from '@/lib/contexts/identity/domain/types'

class FakeUserRepository {
	private users: User[] = []

	async findByClerkId(clerkUserId: string): Promise<User | null> {
		return this.users.find((u) => u.clerkUserId === clerkUserId) ?? null
	}

	async create(input: CreateUserInput): Promise<User> {
		const user: User = {
			id: `user-${this.users.length + 1}`,
			clerkUserId: input.clerkUserId,
			email: input.email,
			tgUserId: null,
			locale: input.locale ?? 'he-IL',
			jurisdiction: input.jurisdiction ?? 'IL',
			role: 'user',
			onboardingState: {},
			createdAt: new Date(),
			deletedAt: null,
		}
		this.users.push(user)
		return user
	}

	async findById(id: string): Promise<User | null> {
		return this.users.find((u) => u.id === id) ?? null
	}
}

class FakeHouseholdRepository {
	private households: Array<Household & { members: Array<{ userId: string; role: string }> }> = []

	async createWithPrimaryMember(name: string, userId: string): Promise<Household> {
		const h: Household & { members: Array<{ userId: string; role: string }> } = {
			id: `household-${this.households.length + 1}`,
			name,
			defaultCurrency: 'ILS',
			defaultJurisdiction: 'IL',
			createdAt: new Date(),
			members: [{ userId, role: 'primary' }],
		}
		this.households.push(h)
		return h
	}
}

describe('IdentityService', () => {
	it('creates a user + household from Clerk webhook', async () => {
		const userRepo = new FakeUserRepository()
		const householdRepo = new FakeHouseholdRepository()
		const service = new IdentityService({ userRepo, householdRepo })

		const user = await service.handleClerkUserCreated({
			clerkUserId: 'clerk_123',
			email: 'test@example.com',
		})

		expect(user.clerkUserId).toBe('clerk_123')
		expect(user.email).toBe('test@example.com')
		expect(user.jurisdiction).toBe('IL')
	})

	it('is idempotent — returns existing user if already created', async () => {
		const userRepo = new FakeUserRepository()
		const householdRepo = new FakeHouseholdRepository()
		const service = new IdentityService({ userRepo, householdRepo })

		const first = await service.handleClerkUserCreated({
			clerkUserId: 'clerk_123',
			email: 'test@example.com',
		})
		const second = await service.handleClerkUserCreated({
			clerkUserId: 'clerk_123',
			email: 'test@example.com',
		})

		expect(first.id).toBe(second.id)
	})
})
```

- [ ] **Step 4: Run test to verify it fails**

```bash
pnpm test __tests__/lib/contexts/identity/services/identity.service.test.ts
```

- [ ] **Step 5: Implement identity service + repositories (interfaces)**

```ts
// lib/contexts/identity/repositories/user.repository.ts
import type { CreateUserInput, User } from '../domain/types'

export interface IUserRepository {
	findByClerkId(clerkUserId: string): Promise<User | null>
	findById(id: string): Promise<User | null>
	create(input: CreateUserInput): Promise<User>
}
```

```ts
// lib/contexts/identity/repositories/household.repository.ts
import type { Household } from '../domain/types'

export interface IHouseholdRepository {
	createWithPrimaryMember(name: string, userId: string): Promise<Household>
}
```

```ts
// lib/contexts/identity/services/identity.service.ts
import type { CreateUserInput, User } from '../domain/types'
import type { IUserRepository } from '../repositories/user.repository'
import type { IHouseholdRepository } from '../repositories/household.repository'

type Deps = {
	userRepo: IUserRepository
	householdRepo: IHouseholdRepository
}

export class IdentityService {
	constructor(private deps: Deps) {}

	async handleClerkUserCreated(input: CreateUserInput): Promise<User> {
		const existing = await this.deps.userRepo.findByClerkId(input.clerkUserId)
		if (existing) return existing

		const user = await this.deps.userRepo.create(input)

		await this.deps.householdRepo.createWithPrimaryMember(
			`${user.email}'s household`,
			user.id,
		)

		return user
	}

	async getUserByClerkId(clerkUserId: string): Promise<User | null> {
		return this.deps.userRepo.findByClerkId(clerkUserId)
	}
}
```

```ts
// lib/contexts/identity/contracts.v1.ts
import type { User } from './domain/types'

export interface IIdentityContract {
	getUserByClerkId(clerkUserId: string): Promise<User | null>
	handleClerkUserCreated(input: { clerkUserId: string; email: string }): Promise<User>
}
```

- [ ] **Step 6: Run tests**

```bash
pnpm test __tests__/lib/contexts/identity/services/identity.service.test.ts
```

Expected: All pass.

- [ ] **Step 7: Commit**

```bash
git add lib/contexts/identity/ __tests__/lib/contexts/identity/
git commit -m "feat: identity context — schema, repository interfaces, service with tests"
```

---

## Task 9: Usage Context Schemas + Stub Contracts for All Contexts

**Files:**
- Create: `lib/contexts/usage/db/schema.ts`, `lib/contexts/usage/contracts.v1.ts`, `lib/contexts/ingestion/contracts.v1.ts`, `lib/contexts/finance/contracts.v1.ts`, `lib/contexts/planning/contracts.v1.ts`, `lib/contexts/agent/contracts.v1.ts`, `lib/contexts/notification/contracts.v1.ts`

- [ ] **Step 1: Create usage schemas (audit_log, usage_events, idempotency_cache, job_runs)**

```ts
// lib/contexts/usage/db/schema.ts
import { bigint, bigserial, inet, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const auditLog = pgTable('audit_log', {
	id: bigserial('id', { mode: 'bigint' }).primaryKey(),
	occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
	actorUserId: uuid('actor_user_id'),
	actorRole: text('actor_role').notNull(), // 'user'|'admin'|'system'|'cron'
	action: text('action').notNull(),
	targetKind: text('target_kind').notNull(),
	targetId: text('target_id').notNull(),
	ipAddress: text('ip_address'),
	userAgent: text('user_agent'),
	channel: text('channel'),
	traceId: text('trace_id'),
	details: jsonb('details'),
})

export const usageEvents = pgTable('usage_events', {
	id: bigserial('id', { mode: 'bigint' }).primaryKey(),
	userId: uuid('user_id').notNull(),
	householdId: uuid('household_id'),
	traceId: text('trace_id'),
	occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
	operation: text('operation').notNull(),
	modelUsed: text('model_used'),
	provider: text('provider'),
	tokensIn: integer('tokens_in'),
	tokensOut: integer('tokens_out'),
	costUsdMilli: bigint('cost_usd_milli', { mode: 'bigint' }),
	durationMs: integer('duration_ms'),
	metadata: jsonb('metadata'),
})

export const idempotencyCache = pgTable('idempotency_cache', {
	key: text('key').primaryKey(),
	userId: uuid('user_id').notNull(),
	responseHash: text('response_hash'),
	cachedResponse: jsonb('cached_response'),
	expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
})

export const jobRuns = pgTable('job_runs', {
	id: uuid('id').primaryKey().defaultRandom(),
	kind: text('kind').notNull(),
	payload: jsonb('payload'),
	state: text('state').notNull().default('pending'), // 'pending'|'running'|'completed'|'failed'
	error: text('error'),
	startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
	finishedAt: timestamp('finished_at', { withTimezone: true }),
})
```

- [ ] **Step 2: Create stub contracts for remaining contexts**

```ts
// lib/contexts/usage/contracts.v1.ts
export interface IUsageContract {
	// Populated in Phase 1+
}
```

```ts
// lib/contexts/ingestion/contracts.v1.ts
export interface IIngestionContract {
	// Populated in Phase 1
}
```

```ts
// lib/contexts/finance/contracts.v1.ts
export interface IFinanceContract {
	// Populated in Phase 1
}
```

```ts
// lib/contexts/planning/contracts.v1.ts
export interface IPlanningContract {
	// Populated in Phase 1
}
```

```ts
// lib/contexts/agent/contracts.v1.ts
export interface IAgentContract {
	// Populated in Phase 1
}
```

```ts
// lib/contexts/notification/contracts.v1.ts
export interface INotificationContract {
	// Populated in Phase 3
}
```

- [ ] **Step 3: Commit**

```bash
git add lib/contexts/
git commit -m "feat: usage context schema + stub contracts for all bounded contexts"
```

---

## Task 10: Client Interfaces + Blob + LLM Implementations

**Files:**
- Create: `lib/shared/clients/interfaces.ts`, `lib/shared/clients/blob.client.ts`, `lib/shared/clients/llm.client.ts`, `lib/shared/clients/llm-ai-sdk.ts`, `lib/shared/clients/memory.client.ts`

- [ ] **Step 1: Define all client interfaces**

```ts
// lib/shared/clients/interfaces.ts
export interface IBlobClient {
	upload(key: string, data: Buffer, contentType: string): Promise<{ url: string }>
	getSignedUrl(key: string, expiresInSecs?: number): Promise<string>
	delete(key: string): Promise<void>
}

export interface ILLMClient {
	chat(params: {
		model: string
		messages: Array<{ role: string; content: string }>
		temperature?: number
		responseFormat?: unknown
	}): Promise<{
		content: string
		model: string
		tokensIn: number
		tokensOut: number
		costUsdMilli: number
	}>
}

export interface IMemoryClient {
	add(userId: string, content: string, metadata?: Record<string, unknown>): Promise<{ id: string }>
	search(userId: string, query: string, k?: number): Promise<Array<{ id: string; content: string; score: number }>>
	list(userId: string): Promise<Array<{ id: string; content: string }>>
	delete(memoryId: string): Promise<void>
}

export interface ISchedulerClient {
	// In Vercel: declarative via vercel.json. In dev: node-cron.
	// Phase 0 leaves this as an interface; Phase 3 implements node-cron for dev.
}
```

- [ ] **Step 2: Implement blob clients**

```bash
pnpm add @vercel/blob @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
```

```ts
// lib/shared/clients/blob.client.ts
import type { IBlobClient } from './interfaces'

export class VercelBlobClient implements IBlobClient {
	async upload(key: string, data: Buffer, contentType: string) {
		const { put } = await import('@vercel/blob')
		const blob = await put(key, data, { access: 'public', contentType })
		return { url: blob.url }
	}

	async getSignedUrl(key: string) {
		// Vercel Blob URLs are already signed
		return key
	}

	async delete(key: string) {
		const { del } = await import('@vercel/blob')
		await del(key)
	}
}

export class S3CompatBlobClient implements IBlobClient {
	constructor(
		private config: {
			endpoint: string
			accessKeyId: string
			secretAccessKey: string
			bucket: string
		}
	) {}

	private async getClient() {
		const { S3Client } = await import('@aws-sdk/client-s3')
		return new S3Client({
			endpoint: this.config.endpoint,
			region: 'us-east-1',
			credentials: {
				accessKeyId: this.config.accessKeyId,
				secretAccessKey: this.config.secretAccessKey,
			},
			forcePathStyle: true,
		})
	}

	async upload(key: string, data: Buffer, contentType: string) {
		const { PutObjectCommand } = await import('@aws-sdk/client-s3')
		const client = await this.getClient()
		await client.send(
			new PutObjectCommand({
				Bucket: this.config.bucket,
				Key: key,
				Body: data,
				ContentType: contentType,
			})
		)
		return { url: `${this.config.endpoint}/${this.config.bucket}/${key}` }
	}

	async getSignedUrl(key: string, expiresInSecs = 900) {
		const { GetObjectCommand } = await import('@aws-sdk/client-s3')
		const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner')
		const client = await this.getClient()
		return getSignedUrl(
			client,
			new GetObjectCommand({ Bucket: this.config.bucket, Key: key }),
			{ expiresIn: expiresInSecs }
		)
	}

	async delete(key: string) {
		const { DeleteObjectCommand } = await import('@aws-sdk/client-s3')
		const client = await this.getClient()
		await client.send(
			new DeleteObjectCommand({ Bucket: this.config.bucket, Key: key })
		)
	}
}
```

- [ ] **Step 3: Implement LLM clients**

```bash
pnpm add openai @ai-sdk/openai
```

```ts
// lib/shared/clients/llm.client.ts
import OpenAI from 'openai'
import type { ILLMClient } from './interfaces'

export class LiteLLMClient implements ILLMClient {
	private openai: OpenAI

	constructor(baseURL: string, apiKey: string) {
		this.openai = new OpenAI({ baseURL, apiKey })
	}

	async chat(params: {
		model: string
		messages: Array<{ role: string; content: string }>
		temperature?: number
		responseFormat?: unknown
	}) {
		const response = await this.openai.chat.completions.create({
			model: params.model,
			messages: params.messages as OpenAI.ChatCompletionMessageParam[],
			temperature: params.temperature ?? 0,
			...(params.responseFormat ? { response_format: params.responseFormat as any } : {}),
		})

		const costHeader = (response as any)?.headers?.['x-litellm-response-cost']
		const costUsdMilli = costHeader
			? Math.round(Number.parseFloat(costHeader) * 100_000)
			: 0

		return {
			content: response.choices[0]?.message?.content ?? '',
			model: response.model,
			tokensIn: response.usage?.prompt_tokens ?? 0,
			tokensOut: response.usage?.completion_tokens ?? 0,
			costUsdMilli,
		}
	}
}
```

```ts
// lib/shared/clients/llm-ai-sdk.ts
import { createOpenAI } from '@ai-sdk/openai'
import { getEnv } from '@/lib/shared/env'

export function getLiteLLMProvider() {
	const env = getEnv()
	return createOpenAI({
		baseURL: env.LITELLM_BASE_URL,
		apiKey: env.LITELLM_API_KEY,
	})
}
```

- [ ] **Step 4: Implement memory client stubs**

```ts
// lib/shared/clients/memory.client.ts
import type { IMemoryClient } from './interfaces'

export class Mem0CloudClient implements IMemoryClient {
	constructor(private apiKey: string) {}

	async add(userId: string, content: string, metadata?: Record<string, unknown>) {
		// TODO: Phase 1 — integrate with Mem0 cloud API
		return { id: `mem-stub-${Date.now()}` }
	}

	async search(userId: string, query: string, k = 5) {
		return []
	}

	async list(userId: string) {
		return []
	}

	async delete(memoryId: string) {}
}

export class Mem0SelfhostClient implements IMemoryClient {
	constructor(private baseUrl: string) {}

	async add(userId: string, content: string, metadata?: Record<string, unknown>) {
		return { id: `mem-stub-${Date.now()}` }
	}

	async search(userId: string, query: string, k = 5) {
		return []
	}

	async list(userId: string) {
		return []
	}

	async delete(memoryId: string) {}
}
```

- [ ] **Step 5: Commit**

```bash
git add lib/shared/clients/
git commit -m "feat: client interfaces + blob (Vercel/S3), LLM (LiteLLM), memory stubs"
```

---

## Task 11: Composition Root (Container)

**Files:**
- Create: `lib/shared/container.ts`

- [ ] **Step 1: Implement the composition root**

```ts
// lib/shared/container.ts
import { getEnv } from './env'
import { InMemoryEventBus } from './event-bus/in-memory.event-bus'
import { WaitUntilJobQueue } from './job-queue/wait-until.job-queue'
import { VercelBlobClient, S3CompatBlobClient } from './clients/blob.client'
import { LiteLLMClient } from './clients/llm.client'
import { Mem0CloudClient, Mem0SelfhostClient } from './clients/memory.client'
import { IdentityService } from '../contexts/identity/services/identity.service'
import type { IBlobClient, ILLMClient, IMemoryClient } from './clients/interfaces'
import type { IEventBus } from './event-bus/types'
import type { IJobQueue } from './job-queue/types'
import { logger } from './telemetry/logger'

export type Container = {
	env: ReturnType<typeof getEnv>
	eventBus: IEventBus
	jobQueue: IJobQueue
	blob: IBlobClient
	llm: ILLMClient
	memory: IMemoryClient
	identityService: IdentityService
}

let _container: Container | undefined

export function getContainer(): Container {
	if (_container) return _container

	const env = getEnv()
	const eventBus = new InMemoryEventBus()

	const jobQueue = new WaitUntilJobQueue(async (job) => {
		logger.info({ jobKind: job.kind }, 'Executing job')
	})

	const blob: IBlobClient =
		env.BLOB_DRIVER === 'vercel'
			? new VercelBlobClient()
			: new S3CompatBlobClient({
					endpoint: env.S3_ENDPOINT!,
					accessKeyId: env.S3_ACCESS_KEY_ID!,
					secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
					bucket: env.S3_BUCKET,
				})

	const llm: ILLMClient = new LiteLLMClient(env.LITELLM_BASE_URL, env.LITELLM_API_KEY)

	const memory: IMemoryClient =
		env.MEMORY_DRIVER === 'mem0_cloud'
			? new Mem0CloudClient(env.MEM0_API_KEY!)
			: new Mem0SelfhostClient(env.MEM0_BASE_URL!)

	// Identity context — uses fake repos until DB is wired (Phase 1 Task 1.1)
	// For now, the Clerk webhook handler is the only consumer
	const identityService = new IdentityService({
		userRepo: {} as any, // Replaced with real Drizzle repo in Phase 1
		householdRepo: {} as any,
	})

	_container = { env, eventBus, jobQueue, blob, llm, memory, identityService }
	return _container
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/shared/container.ts
git commit -m "feat: composition root — wires all interfaces to implementations"
```

---

## Task 12: Design Tokens + Tailwind Config + shadcn + Fonts

**Files:**
- Create: `design-tokens/colors.ts`, `design-tokens/typography.ts`, `design-tokens/spacing.ts`, `design-tokens/radius.ts`, `design-tokens/shadow.ts`, `design-tokens/motion.ts`
- Modify: `tailwind.config.ts`

- [ ] **Step 1: Create design tokens**

```ts
// design-tokens/colors.ts
export const colors = {
	brand: {
		50: '#f0f7ff',
		100: '#e0effe',
		200: '#baddfd',
		300: '#7dc2fc',
		400: '#38a3f8',
		500: '#0e87e9',
		600: '#0269c7',
		700: '#0354a1',
		800: '#074885',
		900: '#0c3d6e',
		950: '#082749',
	},
	// Semantic
	success: { DEFAULT: '#16a34a', light: '#dcfce7', dark: '#14532d' },
	warning: { DEFAULT: '#ca8a04', light: '#fef9c3', dark: '#713f12' },
	danger: { DEFAULT: '#dc2626', light: '#fee2e2', dark: '#7f1d1d' },
	info: { DEFAULT: '#2563eb', light: '#dbeafe', dark: '#1e3a5f' },
	// Confidence badges
	confidence: {
		confirmed: '#16a34a',
		partial: '#ca8a04',
		estimated: '#f97316',
		missing: '#9ca3af',
	},
	// Chart palette (8 distinct, AA contrast verified against white)
	chart: [
		'#0e87e9', '#f97316', '#16a34a', '#8b5cf6',
		'#ec4899', '#14b8a6', '#f59e0b', '#6366f1',
	],
} as const

export type BrandColor = keyof typeof colors.brand
```

```ts
// design-tokens/typography.ts
export const typography = {
	fonts: {
		hebrew: 'var(--font-heebo)',
		latin: 'var(--font-inter)',
		mono: 'var(--font-mono)',
	},
	sizes: {
		xs: '0.75rem',    // 12px
		sm: '0.875rem',   // 14px
		base: '1rem',     // 16px
		lg: '1.125rem',   // 18px
		xl: '1.25rem',    // 20px
		'2xl': '1.5rem',  // 24px
		'3xl': '1.875rem',// 30px
		'4xl': '2.25rem', // 36px
	},
	lineHeights: {
		tight: '1.25',
		normal: '1.5',
		relaxed: '1.75',
	},
} as const
```

```ts
// design-tokens/spacing.ts
export const spacing = {
	0.5: '2px',
	1: '4px',
	2: '8px',
	3: '12px',
	4: '16px',
	6: '24px',
	8: '32px',
	12: '48px',
	16: '64px',
} as const
```

```ts
// design-tokens/radius.ts
export const radius = {
	sm: '0.25rem',
	md: '0.375rem',
	lg: '0.5rem',
	xl: '0.75rem',
	full: '9999px',
} as const
```

```ts
// design-tokens/shadow.ts
export const shadow = {
	sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
	md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
	lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
	xl: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
} as const
```

```ts
// design-tokens/motion.ts
export const motion = {
	duration: {
		fast: '150ms',
		normal: '250ms',
		slow: '350ms',
	},
	easing: {
		default: 'cubic-bezier(0.4, 0, 0.2, 1)',
		in: 'cubic-bezier(0.4, 0, 1, 1)',
		out: 'cubic-bezier(0, 0, 0.2, 1)',
		bounce: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
	},
} as const
```

- [ ] **Step 2: Update tailwind.config.ts to use tokens**

```ts
// tailwind.config.ts
import type { Config } from 'tailwindcss'
import { colors } from './design-tokens/colors'
import { typography } from './design-tokens/typography'
import { radius } from './design-tokens/radius'
import { shadow } from './design-tokens/shadow'

const config: Config = {
	darkMode: 'class',
	content: [
		'./app/**/*.{ts,tsx}',
		'./components/**/*.{ts,tsx}',
		'./lib/**/*.{ts,tsx}',
	],
	theme: {
		extend: {
			colors: {
				brand: colors.brand,
				success: colors.success,
				warning: colors.warning,
				danger: colors.danger,
				info: colors.info,
				confidence: colors.confidence,
			},
			fontFamily: {
				hebrew: [typography.fonts.hebrew, 'sans-serif'],
				latin: [typography.fonts.latin, 'sans-serif'],
			},
			borderRadius: radius,
			boxShadow: shadow,
		},
	},
	plugins: [require('tailwindcss-animate')],
}

export default config
```

```bash
pnpm add -D tailwindcss-animate
```

- [ ] **Step 3: Init shadcn/ui**

```bash
pnpm dlx shadcn@latest init -y
```

When prompted, choose: New York style, Zinc base color, CSS variables = yes.

Then install the first batch of components we need:

```bash
pnpm dlx shadcn@latest add button card badge skeleton sonner
```

- [ ] **Step 4: Set up fonts (Heebo + Inter) via next/font**

This will be done in the root layout (Task 13). For now, commit design tokens.

- [ ] **Step 5: Commit**

```bash
git add design-tokens/ tailwind.config.ts components/ui/
git commit -m "feat: design tokens + Tailwind config + shadcn baseline"
```

---

## Task 13: i18n (next-intl) + Root Layout + Fonts + Theme + Providers

**Files:**
- Create: `messages/he.json`, `messages/en.json`, `i18n/request.ts`, `i18n/routing.ts`, `components/providers.tsx`
- Modify: `app/layout.tsx`

- [ ] **Step 1: Install next-intl and next-themes**

```bash
pnpm add next-intl next-themes
```

- [ ] **Step 2: Create message files**

```json
// messages/he.json
{
	"common": {
		"appName": "מתכנן פיננסי",
		"loading": "טוען...",
		"error": "שגיאה",
		"retry": "נסה שוב",
		"save": "שמור",
		"cancel": "ביטול",
		"delete": "מחק",
		"confirm": "אישור",
		"signIn": "התחברות",
		"signOut": "התנתקות"
	},
	"nav": {
		"overview": "סקירה כללית",
		"chat": "צ'אט",
		"upload": "העלאת מסמכים",
		"documents": "מסמכים",
		"settings": "הגדרות"
	},
	"confidence": {
		"confirmed": "מאושר",
		"partial": "חלקי",
		"estimated": "מוערך",
		"missing": "חסר"
	}
}
```

```json
// messages/en.json
{
	"common": {
		"appName": "Finance Planner",
		"loading": "Loading...",
		"error": "Error",
		"retry": "Retry",
		"save": "Save",
		"cancel": "Cancel",
		"delete": "Delete",
		"confirm": "Confirm",
		"signIn": "Sign in",
		"signOut": "Sign out"
	},
	"nav": {
		"overview": "Overview",
		"chat": "Chat",
		"upload": "Upload",
		"documents": "Documents",
		"settings": "Settings"
	},
	"confidence": {
		"confirmed": "Confirmed",
		"partial": "Partial",
		"estimated": "Estimated",
		"missing": "Missing"
	}
}
```

- [ ] **Step 3: Configure next-intl**

```ts
// i18n/request.ts
import { getRequestConfig } from 'next-intl/server'

export default getRequestConfig(async () => {
	const locale = 'he' // v1: always Hebrew; Phase 4: detect from user profile
	return {
		locale,
		messages: (await import(`@/messages/${locale}.json`)).default,
	}
})
```

Update `next.config.ts`:

```ts
// next.config.ts
import createNextIntlPlugin from 'next-intl/plugin'
import type { NextConfig } from 'next'

const withNextIntl = createNextIntlPlugin('./i18n/request.ts')

const nextConfig: NextConfig = {
	experimental: {
		typedRoutes: true,
	},
}

export default withNextIntl(nextConfig)
```

- [ ] **Step 4: Create providers component**

```tsx
// components/providers.tsx
'use client'

import { ClerkProvider } from '@clerk/nextjs'
import { ThemeProvider } from 'next-themes'
import { Toaster } from '@/components/ui/sonner'
import type { ReactNode } from 'react'

export function Providers({ children }: { children: ReactNode }) {
	return (
		<ClerkProvider>
			<ThemeProvider attribute="class" defaultTheme="system" enableSystem>
				{children}
				<Toaster position="top-center" richColors dir="rtl" />
			</ThemeProvider>
		</ClerkProvider>
	)
}
```

- [ ] **Step 5: Create root layout with fonts**

```tsx
// app/layout.tsx
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getMessages } from 'next-intl/server'
import { Heebo, Inter } from 'next/font/google'
import { Providers } from '@/components/providers'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './globals.css'

const heebo = Heebo({
	subsets: ['hebrew', 'latin'],
	variable: '--font-heebo',
	display: 'swap',
})

const inter = Inter({
	subsets: ['latin', 'latin-ext'],
	variable: '--font-inter',
	display: 'swap',
})

export const metadata: Metadata = {
	title: 'Finance Planner',
	description: 'Personal financial planner',
}

export default async function RootLayout({ children }: { children: ReactNode }) {
	const locale = await getLocale()
	const messages = await getMessages()
	const dir = locale === 'he' ? 'rtl' : 'ltr'

	return (
		<html lang={locale} dir={dir} suppressHydrationWarning>
			<body className={`${heebo.variable} ${inter.variable} font-hebrew antialiased`}>
				<NextIntlClientProvider messages={messages}>
					<Providers>{children}</Providers>
				</NextIntlClientProvider>
			</body>
		</html>
	)
}
```

- [ ] **Step 6: Commit**

```bash
git add messages/ i18n/ components/providers.tsx app/layout.tsx next.config.ts
git commit -m "feat: next-intl (he/en) + root layout + Heebo/Inter fonts + Clerk + theme providers"
```

---

## Task 14: Clerk Auth — Sign-in/Sign-up Pages + Webhook + Middleware

**Files:**
- Create: `app/(auth)/sign-in/[[...sign-in]]/page.tsx`, `app/(auth)/sign-up/[[...sign-up]]/page.tsx`, `app/api/v1/webhooks/clerk/route.ts`
- Modify: `middleware.ts`

- [ ] **Step 1: Create sign-in page**

```tsx
// app/(auth)/sign-in/[[...sign-in]]/page.tsx
import { SignIn } from '@clerk/nextjs'

export default function SignInPage() {
	return (
		<main className="flex min-h-screen items-center justify-center">
			<SignIn />
		</main>
	)
}
```

- [ ] **Step 2: Create sign-up page**

```tsx
// app/(auth)/sign-up/[[...sign-up]]/page.tsx
import { SignUp } from '@clerk/nextjs'

export default function SignUpPage() {
	return (
		<main className="flex min-h-screen items-center justify-center">
			<SignUp />
		</main>
	)
}
```

- [ ] **Step 3: Create Clerk webhook handler**

```ts
// app/api/v1/webhooks/clerk/route.ts
import { headers } from 'next/headers'
import { Webhook } from 'svix'
import type { WebhookEvent } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { logger } from '@/lib/shared/telemetry/logger'

export async function POST(req: Request) {
	const headerPayload = await headers()
	const svixId = headerPayload.get('svix-id')
	const svixTimestamp = headerPayload.get('svix-timestamp')
	const svixSignature = headerPayload.get('svix-signature')

	if (!svixId || !svixTimestamp || !svixSignature) {
		return NextResponse.json({ error: 'Missing svix headers' }, { status: 400 })
	}

	const body = await req.text()
	const webhookSecret = process.env.CLERK_WEBHOOK_SECRET

	if (!webhookSecret) {
		logger.error('CLERK_WEBHOOK_SECRET not set')
		return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 })
	}

	const wh = new Webhook(webhookSecret)
	let event: WebhookEvent

	try {
		event = wh.verify(body, {
			'svix-id': svixId,
			'svix-timestamp': svixTimestamp,
			'svix-signature': svixSignature,
		}) as WebhookEvent
	} catch {
		return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
	}

	switch (event.type) {
		case 'user.created': {
			const { id, email_addresses } = event.data
			const email = email_addresses[0]?.email_address
			if (email) {
				logger.info({ clerkUserId: id, email }, 'Clerk user.created webhook received')
				// TODO: Wire to identityService.handleClerkUserCreated once DB is ready
			}
			break
		}
		default:
			logger.info({ type: event.type }, 'Unhandled Clerk webhook event')
	}

	return NextResponse.json({ received: true })
}
```

```bash
pnpm add svix
```

- [ ] **Step 4: Create middleware with auth + security headers + trace_id**

```ts
// middleware.ts
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { generateTraceId } from '@/lib/shared/telemetry/trace'

const isPublicRoute = createRouteMatcher([
	'/sign-in(.*)',
	'/sign-up(.*)',
	'/api/v1/webhooks/(.*)',
	'/api/v1/cron/(.*)',
	'/api/v1/health',
])

function addSecurityHeaders(response: NextResponse) {
	response.headers.set(
		'Strict-Transport-Security',
		'max-age=63072000; includeSubDomains; preload'
	)
	response.headers.set('X-Frame-Options', 'DENY')
	response.headers.set('X-Content-Type-Options', 'nosniff')
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
	response.headers.set(
		'Permissions-Policy',
		'camera=(self), microphone=(), geolocation=()'
	)
	response.headers.set('Cross-Origin-Opener-Policy', 'same-origin')
	return response
}

export default clerkMiddleware(async (auth, req: NextRequest) => {
	const traceId = generateTraceId()

	if (!isPublicRoute(req)) {
		await auth.protect()
	}

	const response = NextResponse.next()
	response.headers.set('x-request-id', traceId)
	addSecurityHeaders(response)
	return response
})

export const config = {
	matcher: [
		'/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
		'/(api|trpc)(.*)',
	],
}
```

- [ ] **Step 5: Create landing page (redirect to overview or sign-in)**

```tsx
// app/page.tsx
import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'

export default async function LandingPage() {
	const { userId } = await auth()
	if (userId) {
		redirect('/overview')
	}
	redirect('/sign-in')
}
```

- [ ] **Step 6: Commit**

```bash
git add app/(auth)/ app/api/v1/webhooks/clerk/ app/page.tsx middleware.ts
git commit -m "feat: Clerk auth — sign-in/up pages, webhook handler, security middleware"
```

---

## Task 15: Authenticated App Shell + Overview Placeholder

**Files:**
- Create: `app/(app)/layout.tsx`, `app/(app)/overview/page.tsx`, `components/app-shell.tsx`

- [ ] **Step 1: Create the app shell**

```tsx
// components/app-shell.tsx
'use client'

import { UserButton } from '@clerk/nextjs'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
	LayoutDashboard,
	MessageSquare,
	Upload,
	FileText,
	Settings,
} from 'lucide-react'
import type { ReactNode } from 'react'

const navItems = [
	{ href: '/overview', icon: LayoutDashboard, labelKey: 'nav.overview' },
	{ href: '/chat', icon: MessageSquare, labelKey: 'nav.chat' },
	{ href: '/upload', icon: Upload, labelKey: 'nav.upload' },
	{ href: '/documents', icon: FileText, labelKey: 'nav.documents' },
	{ href: '/settings', icon: Settings, labelKey: 'nav.settings' },
] as const

export function AppShell({ children }: { children: ReactNode }) {
	const t = useTranslations()
	const pathname = usePathname()

	return (
		<div className="flex min-h-screen flex-col">
			{/* Header */}
			<header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
				<div className="flex h-14 items-center justify-between px-4">
					<h1 className="text-lg font-bold">{t('common.appName')}</h1>
					<UserButton afterSignOutUrl="/sign-in" />
				</div>
			</header>

			{/* Main content */}
			<main className="flex-1 p-4 md:p-6">{children}</main>

			{/* Bottom nav (mobile) */}
			<nav className="sticky bottom-0 z-40 border-t bg-background md:hidden">
				<div className="flex justify-around py-2">
					{navItems.map((item) => {
						const isActive = pathname.startsWith(item.href)
						const Icon = item.icon
						return (
							<Link
								key={item.href}
								href={item.href}
								className={`flex flex-col items-center gap-1 px-3 py-1 text-xs ${
									isActive ? 'text-brand-600' : 'text-muted-foreground'
								}`}
							>
								<Icon className="h-5 w-5" />
								<span>{t(item.labelKey)}</span>
							</Link>
						)
					})}
				</div>
			</nav>
		</div>
	)
}
```

- [ ] **Step 2: Create authenticated layout**

```tsx
// app/(app)/layout.tsx
import { AppShell } from '@/components/app-shell'
import type { ReactNode } from 'react'

export default function AppLayout({ children }: { children: ReactNode }) {
	return <AppShell>{children}</AppShell>
}
```

- [ ] **Step 3: Create overview placeholder**

```tsx
// app/(app)/overview/page.tsx
import { useTranslations } from 'next-intl'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function OverviewPage() {
	return (
		<div className="space-y-6">
			<h2 className="text-2xl font-bold">סקירה כללית</h2>
			<Card>
				<CardHeader>
					<CardTitle>Phase 0 Complete</CardTitle>
				</CardHeader>
				<CardContent>
					<p className="text-muted-foreground">
						The scaffold is working. Dashboards will be built in Phase 1+.
					</p>
				</CardContent>
			</Card>
		</div>
	)
}
```

- [ ] **Step 4: Commit**

```bash
git add app/(app)/ components/app-shell.tsx
git commit -m "feat: authenticated app shell + overview placeholder"
```

---

## Task 16: Health Check Endpoint

**Files:**
- Create: `app/api/v1/health/route.ts`
- Test: `__tests__/api/health.test.ts`

- [ ] **Step 1: Write health check test**

```ts
// __tests__/api/health.test.ts
import { describe, expect, it } from 'vitest'
import { GET } from '@/app/api/v1/health/route'

describe('GET /api/v1/health', () => {
	it('returns 200 with status ok', async () => {
		const response = await GET()
		const body = await response.json()

		expect(response.status).toBe(200)
		expect(body.status).toBe('ok')
		expect(body.version).toBeTruthy()
		expect(body.timestamp).toBeTruthy()
	})
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
pnpm test __tests__/api/health.test.ts
```

- [ ] **Step 3: Implement health endpoint**

```ts
// app/api/v1/health/route.ts
import { NextResponse } from 'next/server'

export async function GET() {
	return NextResponse.json({
		status: 'ok',
		version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) ?? 'dev',
		timestamp: new Date().toISOString(),
		uptime: process.uptime(),
	})
}
```

- [ ] **Step 4: Run test**

```bash
pnpm test __tests__/api/health.test.ts
```

Expected: Pass.

- [ ] **Step 5: Commit**

```bash
git add app/api/v1/health/ __tests__/api/health.test.ts
git commit -m "feat: health check endpoint — GET /api/v1/health"
```

---

## Task 17: Docker Compose — Postgres + pgvector, Minio, Mem0 + Qdrant

**Files:**
- Create: `docker-compose.yml`, `docker/postgres/init.sql`

- [ ] **Step 1: Create docker-compose.yml**

```yaml
# docker-compose.yml
services:
  db:
    image: pgvector/pgvector:pg16
    ports:
      - "5432:5432"
    environment:
      POSTGRES_USER: dev
      POSTGRES_PASSWORD: dev
      POSTGRES_DB: finance
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./docker/postgres/init.sql:/docker-entrypoint-initdb.d/init.sql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U dev -d finance"]
      interval: 5s
      timeout: 5s
      retries: 5

  minio:
    image: minio/minio:latest
    ports:
      - "9000:9000"
      - "9001:9001"
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    command: server /data --console-address ":9001"
    volumes:
      - minio-data:/data
    healthcheck:
      test: ["CMD", "mc", "ready", "local"]
      interval: 5s
      timeout: 5s
      retries: 5

  qdrant:
    image: qdrant/qdrant:latest
    ports:
      - "6333:6333"
    volumes:
      - qdrant-data:/qdrant/storage

  mem0:
    image: mem0ai/mem0:latest
    ports:
      - "8080:8080"
    environment:
      OPENAI_BASE_URL: ${LITELLM_BASE_URL:-http://host.docker.internal:4000/v1}
      OPENAI_API_KEY: ${LITELLM_API_KEY:-sk-placeholder}
      QDRANT_HOST: qdrant
      QDRANT_PORT: 6333
    depends_on:
      qdrant:
        condition: service_started

volumes:
  pgdata:
  minio-data:
  qdrant-data:
```

- [ ] **Step 2: Create Postgres init script**

```sql
-- docker/postgres/init.sql
-- Enable extensions needed by the app
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

-- Create Minio bucket via mc (done separately; Minio auto-creates on first write)
```

- [ ] **Step 3: Create .env.local for docker dev**

```bash
cp .env.example .env.local
```

The defaults in `.env.example` already point to docker services (localhost:5432, localhost:9000, etc.).

- [ ] **Step 4: Test docker compose**

```bash
docker compose up -d
docker compose ps
```

Expected: All services running (db, minio, qdrant, mem0).

```bash
docker compose logs db | tail -5
```

Expected: "database system is ready to accept connections"

- [ ] **Step 5: Tear down**

```bash
docker compose down
```

- [ ] **Step 6: Commit**

```bash
git add docker-compose.yml docker/
git commit -m "feat: docker-compose — Postgres 16 + pgvector, Minio, Mem0 + Qdrant"
```

---

## Task 18: CI Pipeline (GitHub Actions)

**Files:**
- Create: `.github/workflows/ci.yml`

- [ ] **Step 1: Create CI workflow**

```yaml
# .github/workflows/ci.yml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  check:
    name: Typecheck + Lint + Test + Build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v4
        with:
          version: 9

      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Typecheck
        run: pnpm typecheck

      - name: Lint
        run: pnpm lint

      - name: Unit + Component tests
        run: pnpm test

      - name: Build
        run: pnpm build
        env:
          CLERK_SECRET_KEY: sk_test_placeholder
          CLERK_WEBHOOK_SECRET: whsec_placeholder
          NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: pk_test_placeholder
          LITELLM_BASE_URL: http://localhost:4000/v1
          LITELLM_API_KEY: sk-placeholder
          LLM_MODEL_PLANNER: gpt-4o
          LLM_MODEL_EXTRACTOR: gpt-4o
          LLM_MODEL_VISION: gpt-4o
          LLM_MODEL_FAST: gpt-4o-mini
          LLM_MODEL_EMBEDDING: text-embedding-3-small
          MEMORY_DRIVER: mem0_selfhost
          BLOB_DRIVER: s3
          DEFAULT_JURISDICTION: IL
          DEFAULT_LOCALE: he-IL
          DATABASE_URL: postgres://placeholder:placeholder@localhost:5432/placeholder
```

- [ ] **Step 2: Commit**

```bash
git add .github/
git commit -m "ci: GitHub Actions pipeline — typecheck, lint, test, build"
```

---

## Task 19: PR Template + CODEOWNERS + README

**Files:**
- Create: `.github/PULL_REQUEST_TEMPLATE.md`, `CODEOWNERS`, `README.md`

- [ ] **Step 1: Create PR template**

```markdown
<!-- .github/PULL_REQUEST_TEMPLATE.md -->
## Summary

<!-- What does this PR do? -->

## Checklist

- [ ] Typecheck passes locally before push
- [ ] Unit + integration tests added for new/changed logic
- [ ] No secrets in code or logs (secretlint passes)
- [ ] New endpoint/tool has auth + rate limit + zod validation
- [ ] New UI page has: loading skeleton, empty state, error boundary, mobile breakpoint, a11y
- [ ] i18n: all new user-facing strings in he.json + en.json
- [ ] Observability: new code emits structured log + trace; errors → Sentry
```

- [ ] **Step 2: Create CODEOWNERS**

```
# CODEOWNERS
* @grabin
```

- [ ] **Step 3: Create README**

```markdown
<!-- README.md -->
# Finance Planner

Personal financial planner for Israeli users. Mobile-first, RTL-aware, LLM-powered document extraction and proactive planning.

## Quick Start

### Prerequisites

- Node.js 22+
- pnpm 9+
- Docker (for local dev services)

### Local Development

```bash
# Install dependencies
pnpm install

# Start infrastructure (Postgres, Minio, Mem0, Qdrant)
docker compose up -d

# Copy env and configure
cp .env.example .env.local
# Edit .env.local with your Clerk and LiteLLM keys

# Run migrations
pnpm db:migrate

# Start dev server
pnpm dev
```

### Commands

| Command | Description |
|---|---|
| `pnpm dev` | Start dev server (Turbopack) |
| `pnpm build` | Production build |
| `pnpm test` | Run tests |
| `pnpm lint` | Biome check |
| `pnpm typecheck` | TypeScript type check |
| `pnpm db:generate` | Generate Drizzle migrations |
| `pnpm db:migrate` | Apply migrations |
| `pnpm db:studio` | Open Drizzle Studio |

## Architecture

See `docs/superpowers/specs/2026-04-26-finance-platform-design.md` for the full design spec.

- **Stack:** Next.js 15 App Router, TypeScript (strict), Drizzle ORM, Postgres 16 + pgvector
- **Auth:** Clerk
- **LLM:** LiteLLM proxy (model-agnostic)
- **Memory:** Mem0
- **UI:** shadcn/ui + Tailwind + RTL (next-intl)
```

- [ ] **Step 4: Commit**

```bash
git add .github/PULL_REQUEST_TEMPLATE.md CODEOWNERS README.md
git commit -m "docs: PR template, CODEOWNERS, README"
```

---

## Task 20: Design System Primitives (Phase 0 subset)

**Files:**
- Create: `components/ds/money-amount.tsx`, `components/ds/confidence-badge.tsx`, `components/ds/empty-state.tsx`, `components/ds/error-state.tsx`, `components/ds/loading-skeleton.tsx`

- [ ] **Step 1: Create MoneyAmount component**

```tsx
// components/ds/money-amount.tsx
'use client'

import { useLocale } from 'next-intl'
import { type MoneyMinor, formatMoney } from '@/lib/shared/types/money'

type Props = {
	value: MoneyMinor
	className?: string
	size?: 'sm' | 'md' | 'lg'
}

const sizeClasses = {
	sm: 'text-sm',
	md: 'text-base',
	lg: 'text-2xl font-bold',
}

export function MoneyAmount({ value, className = '', size = 'md' }: Props) {
	const locale = useLocale()
	const formatted = formatMoney(value, locale === 'he' ? 'he-IL' : 'en')

	return (
		<span className={`tabular-nums ${sizeClasses[size]} ${className}`} dir="ltr">
			{formatted}
		</span>
	)
}
```

- [ ] **Step 2: Create ConfidenceBadge component**

```tsx
// components/ds/confidence-badge.tsx
import { Badge } from '@/components/ui/badge'
import { useTranslations } from 'next-intl'

type ConfidenceLevel = 'confirmed' | 'partial' | 'estimated' | 'missing'

const variants: Record<ConfidenceLevel, string> = {
	confirmed: 'bg-confidence-confirmed/10 text-confidence-confirmed border-confidence-confirmed/20',
	partial: 'bg-confidence-partial/10 text-confidence-partial border-confidence-partial/20',
	estimated: 'bg-confidence-estimated/10 text-confidence-estimated border-confidence-estimated/20',
	missing: 'bg-confidence-missing/10 text-confidence-missing border-confidence-missing/20',
}

type Props = {
	level: ConfidenceLevel
	className?: string
}

export function ConfidenceBadge({ level, className = '' }: Props) {
	const t = useTranslations('confidence')

	return (
		<Badge variant="outline" className={`${variants[level]} ${className}`}>
			{t(level)}
		</Badge>
	)
}
```

- [ ] **Step 3: Create EmptyState component**

```tsx
// components/ds/empty-state.tsx
import { Button } from '@/components/ui/button'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

type Props = {
	icon?: LucideIcon
	title: string
	description: string
	action?: {
		label: string
		onClick: () => void
	}
	children?: ReactNode
}

export function EmptyState({ icon: Icon, title, description, action, children }: Props) {
	return (
		<div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
			{Icon && <Icon className="h-12 w-12 text-muted-foreground/50" />}
			<div className="space-y-1">
				<h3 className="text-lg font-semibold">{title}</h3>
				<p className="text-sm text-muted-foreground">{description}</p>
			</div>
			{action && (
				<Button onClick={action.onClick}>{action.label}</Button>
			)}
			{children}
		</div>
	)
}
```

- [ ] **Step 4: Create ErrorState component**

```tsx
// components/ds/error-state.tsx
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslations } from 'next-intl'

type Props = {
	message?: string
	onRetry?: () => void
}

export function ErrorState({ message, onRetry }: Props) {
	const t = useTranslations('common')

	return (
		<div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
			<AlertTriangle className="h-12 w-12 text-danger" />
			<div className="space-y-1">
				<h3 className="text-lg font-semibold">{t('error')}</h3>
				{message && <p className="text-sm text-muted-foreground">{message}</p>}
			</div>
			{onRetry && (
				<Button variant="outline" onClick={onRetry}>
					{t('retry')}
				</Button>
			)}
		</div>
	)
}
```

- [ ] **Step 5: Create LoadingSkeleton component**

```tsx
// components/ds/loading-skeleton.tsx
import { Skeleton } from '@/components/ui/skeleton'

type Props = {
	variant?: 'card' | 'list' | 'chart' | 'kpi'
	count?: number
}

export function LoadingSkeleton({ variant = 'card', count = 1 }: Props) {
	const items = Array.from({ length: count })

	switch (variant) {
		case 'kpi':
			return (
				<div className="flex gap-4">
					{items.map((_, i) => (
						<div key={i} className="flex-1 space-y-2 rounded-lg border p-4">
							<Skeleton className="h-4 w-20" />
							<Skeleton className="h-8 w-32" />
						</div>
					))}
				</div>
			)
		case 'chart':
			return <Skeleton className="h-64 w-full rounded-lg" />
		case 'list':
			return (
				<div className="space-y-2">
					{items.map((_, i) => (
						<Skeleton key={i} className="h-12 w-full rounded-md" />
					))}
				</div>
			)
		default:
			return (
				<div className="space-y-4">
					{items.map((_, i) => (
						<Skeleton key={i} className="h-32 w-full rounded-lg" />
					))}
				</div>
			)
	}
}
```

- [ ] **Step 6: Commit**

```bash
git add components/ds/
git commit -m "feat: design system primitives — MoneyAmount, ConfidenceBadge, EmptyState, ErrorState, LoadingSkeleton"
```

---

## Task 21: vercel.json + next.config.ts Finalization

**Files:**
- Create: `vercel.json`
- Modify: `next.config.ts`

- [ ] **Step 1: Create vercel.json (cron stubs for future phases)**

```json
{
  "crons": []
}
```

Cron routes will be added in Phase 3. Empty array for now so the file exists.

- [ ] **Step 2: Verify full build succeeds**

```bash
pnpm build
```

Expected: Build completes without errors.

- [ ] **Step 3: Verify dev server works**

```bash
pnpm dev &
sleep 5
curl -s http://localhost:3000/api/v1/health | python3 -m json.tool
kill %1
```

Expected: `{"status": "ok", ...}`

- [ ] **Step 4: Commit**

```bash
git add vercel.json
git commit -m "chore: vercel.json + build verification"
```

---

## Task 22: Final Integration Test — Full Loop

- [ ] **Step 1: Start docker + dev server**

```bash
docker compose up -d
pnpm dev &
sleep 5
```

- [ ] **Step 2: Verify health endpoint**

```bash
curl -s http://localhost:3000/api/v1/health
```

Expected: `{"status":"ok","version":"dev",...}`

- [ ] **Step 3: Verify auth redirect**

```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/overview
```

Expected: `307` (redirect to sign-in).

- [ ] **Step 4: Verify docker services**

```bash
docker compose ps --format "table {{.Name}}\t{{.Status}}"
```

Expected: All services "Up" or "running".

- [ ] **Step 5: Verify typecheck + lint + tests**

```bash
pnpm typecheck && pnpm lint && pnpm test
```

Expected: All pass.

- [ ] **Step 6: Clean up**

```bash
kill %1
docker compose down
```

- [ ] **Step 7: Final commit if any cleanup needed**

```bash
git status
# If clean: done. If changes: commit with "chore: phase 0 final cleanup"
```

---

## Exit Criteria Verification

| Criterion | How to verify |
|---|---|
| `pnpm dev` works | Task 22 Step 2 — health returns 200 |
| `docker compose up` works | Task 22 Step 4 — all services running |
| Push to main deploys green | CI pipeline (Task 18) passes typecheck + lint + test + build |
| Login flow works end-to-end | Task 22 Step 3 — unauthenticated redirects to sign-in; Clerk pages render |
| Health check returns 200 | Task 22 Step 2 |

# Phase 1 End-to-End — Make the 106 spine actually work

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Phase 1's exit criterion pass: a user uploads a Form 106 PDF, the system classifies/extracts/stores it, and the chat agent can answer "what was my gross salary?" with a citation linking back to the document.

**Architecture:** The wiring already exists — `/api/v1/upload` writes a `documents` row and enqueues an `extract-document` job; `ExtractionService` already orchestrates classify → extract → onComplete. What's missing are the *adapters*: the job-queue executor is a no-op, `extractText` returns `''`, the `onExtractionCompleted` and `onBacklogCreated` callbacks are no-ops, the agent runtime doesn't exist (chat is a raw `streamText` wrapper), and the `ai` package is at v4 while its providers are at v5 — runtime mismatch. We replace each no-op with the real adapter, fix the package mismatch, and build a minimal agent on top of AI SDK v5's native tool-calling (LangGraph deferred to a later phase per spec §11 — flagged as a deviation).

**Tech Stack:** TypeScript, Next.js 16 (Turbopack), Drizzle ORM, Postgres, Minio (S3-compat), AI SDK v5 (`ai`, `@ai-sdk/openai`, `@ai-sdk/react`), `pdf-parse` for PDF text extraction, vitest. NVIDIA Inference Hub via OpenAI-compatible surface.

**Deviations from spec, flagged for sign-off:**
- Using AI SDK v5's `streamText({ tools, maxSteps })` instead of LangGraph deep-agent (Spec §11.1) — saves ~3-4 hours of plumbing for the same end-user behavior on the happy path. LangGraph stays as the eventual target when subagents / persistent agent state are needed.
- Mem0 stays stubbed (memory injection into LLM calls is Phase 2 territory).
- `extraction_backlog` writer added but no `/admin/backlog` UI (Spec §16.7) — out of scope.

**Out of scope (NOT in this plan):**
- OCR fallback for image-based PDFs (`IOCRClient`, Spec §9.6) — text-only PDFs only for now
- pgcrypto encryption, RLS policies (Spec §19) — separate hardening pass
- Cost telemetry recording into `usage_events` (Spec §20) — separate plan
- Sentry/PostHog/LangSmith init (Spec §18) — separate plan
- Real anomaly engine, second extractor — Phase 2

---

## File structure summary

**New files (8):**
- `lib/shared/clients/pdf.client.ts` — `IPdfClient.extractText(buffer)` interface + `PdfParseClient` impl
- `lib/contexts/ingestion/repositories/extraction-version.repository.ts` + `.drizzle.ts`
- `lib/contexts/ingestion/repositories/extraction-backlog.repository.ts` + `.drizzle.ts`
- `lib/shared/job-queue/executor.ts` — kind-routed dispatcher built on top of the existing executor signature
- `lib/contexts/agent/runtime/agent.ts` — minimal AI-SDK-v5-based agent runtime (system-prompt + tools + streamText)
- `lib/contexts/agent/services/agent.service.ts` — `IAgentContract.chat()` impl that owns the conversation row + streaming pipeline
- `__tests__/lib/shared/clients/pdf.client.test.ts`
- `__tests__/lib/contexts/agent/runtime/agent.test.ts`
- `__tests__/lib/contexts/ingestion/repositories/extraction-version.repository.test.ts`

**Modified files (7):**
- `lib/contexts/ingestion/services/classification.service.ts:65` — use env var, not literal string
- `lib/contexts/ingestion/extractors/form-106/extractor.ts:33-46` — use env model role
- `lib/shared/clients/blob.client.ts` — add `download(key) → Buffer` (already needed; verify or extend)
- `lib/shared/container.ts` — wire all adapters; build agent
- `app/api/v1/chat/route.ts` — replace raw streamText with `agentService.chat()`
- `package.json` — bump `ai` from `^4.3.19` to `^5.0.0` (matches `@ai-sdk/openai@^3` and `@ai-sdk/react@^2`)
- `__tests__/lib/contexts/ingestion/services/extraction.service.test.ts` — likely needs the new model env var

---

## Task 1: Fix the classifier model-name literal-string bug

**Files:**
- Modify: `lib/contexts/ingestion/services/classification.service.ts:65`
- Test: `__tests__/lib/contexts/ingestion/services/classification.service.test.ts`

- [ ] **Step 1: Read the existing test to see how the LLM client is mocked**

Run: `cat __tests__/lib/contexts/ingestion/services/classification.service.test.ts`

Look at how `llm.chat` is mocked. The fix shouldn't break existing tests; we just need to assert the model name now equals `process.env.LLM_MODEL_FAST`.

- [ ] **Step 2: Add a failing test for the model name**

Add this test inside the existing `describe('ClassificationService')` block:

```ts
it('passes process.env.LLM_MODEL_FAST as the model name', async () => {
  process.env.LLM_MODEL_FAST = 'nvcf/test/fast-model'
  const llm = { chat: vi.fn().mockResolvedValue({
    content: '{"extractor_key":"unknown","confidence":0,"reason":"x"}',
    model: 'nvcf/test/fast-model', tokensIn: 0, tokensOut: 0, costUsdMilli: 0,
  })}
  const svc = new ClassificationService(llm as any, [])
  await svc.classify({ documentId: 'd', excerpt: '', filename: 'f', userId: 'u' })
  expect(llm.chat).toHaveBeenCalledWith(expect.objectContaining({
    model: 'nvcf/test/fast-model',
  }))
})
```

- [ ] **Step 3: Run the test and verify it fails**

Run: `pnpm test __tests__/lib/contexts/ingestion/services/classification.service.test.ts -- -t "LLM_MODEL_FAST"`
Expected: FAIL — actual model is the literal string `"LLM_MODEL_FAST"`.

- [ ] **Step 4: Fix the bug**

Edit `lib/contexts/ingestion/services/classification.service.ts:65`:

```ts
// before
model: 'LLM_MODEL_FAST',
// after
model: process.env.LLM_MODEL_FAST ?? 'gpt-4o-mini',
```

- [ ] **Step 5: Run tests, verify passing**

Run: `pnpm test __tests__/lib/contexts/ingestion/services/classification.service.test.ts`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add lib/contexts/ingestion/services/classification.service.ts \
        __tests__/lib/contexts/ingestion/services/classification.service.test.ts
git commit -m "fix(ingestion): classifier reads LLM_MODEL_FAST from env, not literal string"
```

---

## Task 2: Form 106 extractor reads the model from env

**Files:**
- Modify: `lib/contexts/ingestion/extractors/form-106/extractor.ts:33-46`
- Test: `__tests__/lib/contexts/ingestion/extractors/form-106/extractor.test.ts`

- [ ] **Step 1: Add a failing test asserting the model name comes from env**

Append to the form-106 extractor test:

```ts
it('passes process.env.LLM_MODEL_EXTRACTOR as the model name', async () => {
  process.env.LLM_MODEL_EXTRACTOR = 'nvcf/test/extractor-model'
  const llm = { chat: vi.fn().mockResolvedValue({
    content: '{}', model: 'x', tokensIn: 0, tokensOut: 0, costUsdMilli: 0,
  })}
  const e = new Form106Extractor(llm as any)
  await e.extract({ documentId:'d', userId:'u', text:'t', blobUrl:'b', filename:'f', mime:'application/pdf' })
  expect(llm.chat).toHaveBeenCalledWith(expect.objectContaining({
    model: 'nvcf/test/extractor-model',
  }))
})
```

- [ ] **Step 2: Run, expect FAIL** (current code has `model: 'claude-sonnet-4-20250514'` hardcoded).

Run: `pnpm test __tests__/lib/contexts/ingestion/extractors/form-106/extractor.test.ts -- -t "LLM_MODEL_EXTRACTOR"`

- [ ] **Step 3: Fix**

Edit `lib/contexts/ingestion/extractors/form-106/extractor.ts:33`:

```ts
// before
const response = await this.llm.chat({
  model: 'claude-sonnet-4-20250514',
// after
const response = await this.llm.chat({
  model: process.env.LLM_MODEL_EXTRACTOR ?? 'gpt-4o',
```

- [ ] **Step 4: Run, expect PASS**

- [ ] **Step 5: Commit**

```bash
git commit -am "fix(ingestion): form-106 extractor reads LLM_MODEL_EXTRACTOR from env"
```

---

## Task 3: PDF text extraction client

**Files:**
- Create: `lib/shared/clients/pdf.client.ts`
- Test: `__tests__/lib/shared/clients/pdf.client.test.ts`
- Test fixture: `__tests__/fixtures/sample.pdf` (committed)

- [ ] **Step 1: Add `pdf-parse` dependency**

```bash
pnpm add pdf-parse@^1.1.1
pnpm add -D @types/pdf-parse
```

- [ ] **Step 2: Generate a tiny test PDF fixture**

Use Node + `pdfkit` (or any one-off generator) to produce `__tests__/fixtures/sample.pdf` containing the literal string `Form 106 sample — gross salary 500000`. Commit this binary file (it's tiny, ~2 KB). One-shot script:

```bash
mkdir -p __tests__/fixtures
node -e "
const PDFDocument = require('pdfkit');
const fs = require('fs');
const doc = new PDFDocument();
doc.pipe(fs.createWriteStream('__tests__/fixtures/sample.pdf'));
doc.fontSize(12).text('Form 106 sample — gross salary 500000');
doc.end();
" 2>/dev/null || pnpm add -D pdfkit && node -e "
const PDFDocument = require('pdfkit');
const fs = require('fs');
const doc = new PDFDocument();
doc.pipe(fs.createWriteStream('__tests__/fixtures/sample.pdf'));
doc.fontSize(12).text('Form 106 sample — gross salary 500000');
doc.end();
"
```

- [ ] **Step 3: Write the failing test**

`__tests__/lib/shared/clients/pdf.client.test.ts`:

```ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PdfParseClient } from '@/lib/shared/clients/pdf.client'

describe('PdfParseClient', () => {
  it('extracts text from a PDF buffer', async () => {
    const buf = readFileSync(join(process.cwd(), '__tests__/fixtures/sample.pdf'))
    const client = new PdfParseClient()
    const text = await client.extractText(buf)
    expect(text).toContain('Form 106 sample')
    expect(text).toContain('500000')
  })

  it('returns empty string on empty/garbage buffer', async () => {
    const client = new PdfParseClient()
    const text = await client.extractText(Buffer.from(''))
    expect(text).toBe('')
  })
})
```

- [ ] **Step 4: Run, expect FAIL (file does not exist yet)**

Run: `pnpm test __tests__/lib/shared/clients/pdf.client.test.ts`

- [ ] **Step 5: Implement `pdf.client.ts`**

```ts
import pdfParse from 'pdf-parse'

export interface IPdfClient {
  extractText(buffer: Buffer): Promise<string>
}

export class PdfParseClient implements IPdfClient {
  async extractText(buffer: Buffer): Promise<string> {
    if (!buffer || buffer.length === 0) return ''
    try {
      const result = await pdfParse(buffer)
      return result.text ?? ''
    } catch {
      return ''
    }
  }
}
```

- [ ] **Step 6: Run, expect PASS. Commit.**

```bash
git add lib/shared/clients/pdf.client.ts \
        __tests__/lib/shared/clients/pdf.client.test.ts \
        __tests__/fixtures/sample.pdf \
        package.json pnpm-lock.yaml
git commit -m "feat(shared): add PdfParseClient for PDF text extraction"
```

---

## Task 4: Add `download(key)` to the blob client

**Files:**
- Modify: `lib/shared/clients/blob.client.ts`
- Modify: `lib/shared/clients/interfaces.ts` (extend `IBlobClient`)
- Test: `__tests__/lib/shared/clients/blob.client.test.ts` (create)

The `IBlobClient` currently exposes `upload`. We need `download(blobUrl)` so `extractText` can fetch the PDF.

- [ ] **Step 1: Read the current interface**

Run: `cat lib/shared/clients/interfaces.ts`. Note the current shape.

- [ ] **Step 2: Add the method to the interface**

Edit `lib/shared/clients/interfaces.ts`, add to `IBlobClient`:

```ts
export interface IBlobClient {
  upload(key: string, body: Buffer, mime: string): Promise<{ url: string }>
  /** Downloads the bytes for a previously-uploaded object by SHA-256 key. */
  download(key: string): Promise<Buffer>
}
```

- [ ] **Step 3: Write a unit test for the S3-compat download path**

`__tests__/lib/shared/clients/blob.client.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { S3CompatBlobClient } from '@/lib/shared/clients/blob.client'

describe('S3CompatBlobClient.download', () => {
  it('round-trips a buffer through Minio', async () => {
    const c = new S3CompatBlobClient({
      endpoint: process.env.S3_ENDPOINT ?? 'http://localhost:9000',
      accessKeyId: process.env.S3_ACCESS_KEY_ID ?? 'minioadmin',
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? 'minioadmin',
      bucket: process.env.S3_BUCKET ?? 'finance',
    })
    const key = `test/${Date.now()}.bin`
    const body = Buffer.from('hello world')
    await c.upload(key, body, 'application/octet-stream')
    const got = await c.download(key)
    expect(got.equals(body)).toBe(true)
  })
})
```

This test will be skipped in CI without Minio; mark it with `it.skipIf(!process.env.S3_ENDPOINT)`. Adjust:

```ts
;(process.env.S3_ENDPOINT ? it : it.skip)('round-trips...', async () => { ... })
```

- [ ] **Step 4: Run, expect FAIL — `download` not implemented**

Run: `pnpm test __tests__/lib/shared/clients/blob.client.test.ts`

- [ ] **Step 5: Implement `download` on both S3-compat and Vercel clients**

Edit `lib/shared/clients/blob.client.ts` — `S3CompatBlobClient`:

```ts
async download(key: string): Promise<Buffer> {
  const { GetObjectCommand } = await import('@aws-sdk/client-s3')
  const client = await this.getClient()
  const res = await client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }))
  if (!res.Body) return Buffer.alloc(0)
  // AWS SDK v3 returns a stream; collect to buffer
  const chunks: Buffer[] = []
  for await (const chunk of res.Body as AsyncIterable<Buffer>) chunks.push(chunk)
  return Buffer.concat(chunks)
}
```

`VercelBlobClient.download` — fetch the URL:

```ts
async download(key: string): Promise<Buffer> {
  const url = `${process.env.BLOB_READ_BASE_URL ?? ''}/${key}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`blob fetch failed: ${res.status}`)
  const ab = await res.arrayBuffer()
  return Buffer.from(ab)
}
```

- [ ] **Step 6: Run, expect PASS (Minio test runs since dev container has it). Commit.**

```bash
git commit -am "feat(shared): blob clients support download(key)"
```

---

## Task 5: ExtractionVersion repository

**Files:**
- Create: `lib/contexts/ingestion/repositories/extraction-version.repository.ts`
- Create: `lib/contexts/ingestion/repositories/extraction-version.repository.drizzle.ts`
- Test: `__tests__/lib/contexts/ingestion/repositories/extraction-version.repository.test.ts`

We need to write to `extraction_versions` when an extraction completes — `onExtractionCompleted` will use this.

- [ ] **Step 1: Define the interface**

`lib/contexts/ingestion/repositories/extraction-version.repository.ts`:

```ts
export type CreateExtractionVersionInput = {
  documentId: string
  extractorKey: string
  extractorVersion: string
  modelUsed: string | null
  status: 'ok' | 'partial' | 'needs_review' | 'failed'
  rawOutputJson: unknown
  confidenceScore: number | null
}

export type ExtractionVersion = CreateExtractionVersionInput & {
  id: string
  startedAt: Date
  finishedAt: Date | null
}

export interface IExtractionVersionRepository {
  create(input: CreateExtractionVersionInput): Promise<ExtractionVersion>
}
```

- [ ] **Step 2: Failing test (uses real DB)**

`__tests__/lib/contexts/ingestion/repositories/extraction-version.repository.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getDrizzle } from '@/lib/shared/db/client'
import { DrizzleExtractionVersionRepository } from '@/lib/contexts/ingestion/repositories/extraction-version.repository.drizzle'
import { DrizzleDocumentRepository } from '@/lib/contexts/ingestion/repositories/document.repository.drizzle'
import { DrizzleUserRepository } from '@/lib/contexts/identity/repositories/user.repository.drizzle'

const HAS_DB = !!process.env.DATABASE_URL
const d = HAS_DB ? describe : describe.skip

d('DrizzleExtractionVersionRepository', () => {
  it('creates an extraction_versions row tied to a document', async () => {
    const db = getDrizzle(process.env.DATABASE_URL!)
    const userRepo = new DrizzleUserRepository(db)
    const docRepo = new DrizzleDocumentRepository(db)
    const repo = new DrizzleExtractionVersionRepository(db)

    const u = await userRepo.create({
      clerkUserId: `clerk_test_${Date.now()}`,
      email: `t${Date.now()}@dev.local`,
    })
    const doc = await docRepo.create({
      userId: u.id,
      sha256: `sha_${Date.now()}`,
      blobUrl: 'minio://x',
      mime: 'application/pdf',
      originalFilename: 'x.pdf',
      ingestedVia: 'web',
    })

    const v = await repo.create({
      documentId: doc.id,
      extractorKey: 'form_106',
      extractorVersion: '1',
      modelUsed: 'test',
      status: 'ok',
      rawOutputJson: { hello: 'world' },
      confidenceScore: 0.9,
    })

    expect(v.id).toBeDefined()
    expect(v.documentId).toBe(doc.id)
    expect(v.status).toBe('ok')
  })
})
```

- [ ] **Step 3: Run, expect FAIL — class missing**

- [ ] **Step 4: Implement the Drizzle repo**

`lib/contexts/ingestion/repositories/extraction-version.repository.drizzle.ts`:

```ts
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import { extractionVersions } from '../db/schema'
import type {
  CreateExtractionVersionInput,
  ExtractionVersion,
  IExtractionVersionRepository,
} from './extraction-version.repository'

export class DrizzleExtractionVersionRepository implements IExtractionVersionRepository {
  constructor(private db: NodePgDatabase<any>) {}

  async create(input: CreateExtractionVersionInput): Promise<ExtractionVersion> {
    const [row] = await this.db
      .insert(extractionVersions)
      .values({
        documentId: input.documentId,
        extractorKey: input.extractorKey,
        extractorVersion: input.extractorVersion,
        modelUsed: input.modelUsed ?? null,
        status: input.status,
        rawOutputJson: input.rawOutputJson as object,
        confidenceScore: input.confidenceScore != null ? String(input.confidenceScore) : null,
        finishedAt: new Date(),
      })
      .returning()

    return {
      id: row.id,
      documentId: row.documentId,
      extractorKey: row.extractorKey,
      extractorVersion: row.extractorVersion,
      modelUsed: row.modelUsed,
      status: row.status as ExtractionVersion['status'],
      rawOutputJson: row.rawOutputJson,
      confidenceScore: row.confidenceScore != null ? Number(row.confidenceScore) : null,
      startedAt: row.startedAt,
      finishedAt: row.finishedAt,
    }
  }
}
```

- [ ] **Step 5: Run, expect PASS. Commit.**

```bash
git add lib/contexts/ingestion/repositories/extraction-version.repository.ts \
        lib/contexts/ingestion/repositories/extraction-version.repository.drizzle.ts \
        __tests__/lib/contexts/ingestion/repositories/extraction-version.repository.test.ts
git commit -m "feat(ingestion): add ExtractionVersion repository"
```

---

## Task 6: ExtractionBacklog repository

**Files:**
- Create: `lib/contexts/ingestion/repositories/extraction-backlog.repository.ts`
- Create: `lib/contexts/ingestion/repositories/extraction-backlog.repository.drizzle.ts`
- Test: `__tests__/lib/contexts/ingestion/repositories/extraction-backlog.repository.test.ts`

Same pattern as Task 5 but for the `extraction_backlog` table.

- [ ] **Step 1: Interface**

`lib/contexts/ingestion/repositories/extraction-backlog.repository.ts`:

```ts
export type CreateBacklogInput = {
  userId: string
  documentId: string
  sha256: string
  suggestedFormKey: string | null
  classifierOutput: unknown
  textExcerptRedacted: string
  userDescription: string | null
}

export interface IExtractionBacklogRepository {
  create(input: CreateBacklogInput): Promise<{ id: string }>
}
```

- [ ] **Step 2: Failing test mirroring Task 5's structure** (write a row, fetch by id, assert fields).

```ts
import { afterAll, describe, expect, it } from 'vitest'
import { getDrizzle } from '@/lib/shared/db/client'
import { extractionBacklog } from '@/lib/contexts/ingestion/db/schema'
import { eq } from 'drizzle-orm'
import { DrizzleExtractionBacklogRepository } from '@/lib/contexts/ingestion/repositories/extraction-backlog.repository.drizzle'
import { DrizzleDocumentRepository } from '@/lib/contexts/ingestion/repositories/document.repository.drizzle'
import { DrizzleUserRepository } from '@/lib/contexts/identity/repositories/user.repository.drizzle'

const d = process.env.DATABASE_URL ? describe : describe.skip

d('DrizzleExtractionBacklogRepository', () => {
  it('inserts a row with status=reported', async () => {
    const db = getDrizzle(process.env.DATABASE_URL!)
    const userRepo = new DrizzleUserRepository(db)
    const docRepo  = new DrizzleDocumentRepository(db)
    const repo     = new DrizzleExtractionBacklogRepository(db)

    const u = await userRepo.create({ clerkUserId:`c_${Date.now()}`, email:`t${Date.now()}@e.local` })
    const doc = await docRepo.create({
      userId: u.id, sha256:`s_${Date.now()}`, blobUrl:'minio://x',
      mime:'application/pdf', originalFilename:'x.pdf', ingestedVia:'web',
    })
    const r = await repo.create({
      userId: u.id, documentId: doc.id, sha256: doc.sha256,
      suggestedFormKey: null, classifierOutput: { reason:'low conf' },
      textExcerptRedacted: 'redacted', userDescription: null,
    })
    const [row] = await db.select().from(extractionBacklog).where(eq(extractionBacklog.id, r.id))
    expect(row.status).toBe('reported')
  })
})
```

- [ ] **Step 3: Run, expect FAIL.**

- [ ] **Step 4: Implement**

`lib/contexts/ingestion/repositories/extraction-backlog.repository.drizzle.ts`:

```ts
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import { extractionBacklog } from '../db/schema'
import type { CreateBacklogInput, IExtractionBacklogRepository } from './extraction-backlog.repository'

export class DrizzleExtractionBacklogRepository implements IExtractionBacklogRepository {
  constructor(private db: NodePgDatabase<any>) {}

  async create(input: CreateBacklogInput): Promise<{ id: string }> {
    const [row] = await this.db
      .insert(extractionBacklog)
      .values({
        userId: input.userId,
        documentId: input.documentId,
        sha256: input.sha256,
        suggestedFormKey: input.suggestedFormKey,
        classifierOutput: input.classifierOutput as object,
        textExcerptRedacted: input.textExcerptRedacted,
        userDescription: input.userDescription,
      })
      .returning({ id: extractionBacklog.id })
    return { id: row.id }
  }
}
```

- [ ] **Step 5: Run, expect PASS. Commit.**

```bash
git add lib/contexts/ingestion/repositories/extraction-backlog.repository* \
        __tests__/lib/contexts/ingestion/repositories/extraction-backlog.repository.test.ts
git commit -m "feat(ingestion): add ExtractionBacklog repository"
```

---

## Task 7: Job-queue executor with kind-based dispatch

**Files:**
- Create: `lib/shared/job-queue/executor.ts`
- Test: `__tests__/lib/shared/job-queue/executor.test.ts`
- Modify: `lib/shared/container.ts` (we'll wire it in Task 9)

Today the executor in `container.ts:50-52` is `async (job) => logger.info(...)`. We move dispatch logic into a typed router so each job kind has a clear handler.

- [ ] **Step 1: Failing test**

`__tests__/lib/shared/job-queue/executor.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest'
import { buildJobExecutor } from '@/lib/shared/job-queue/executor'

describe('buildJobExecutor', () => {
  it('routes by job.kind', async () => {
    const onExtract = vi.fn().mockResolvedValue(undefined)
    const exec = buildJobExecutor({ 'extract-document': onExtract })
    await exec({ kind: 'extract-document', payload: { documentId: 'd', userId: 'u' } })
    expect(onExtract).toHaveBeenCalledWith({ documentId: 'd', userId: 'u' })
  })

  it('throws on unknown kind', async () => {
    const exec = buildJobExecutor({})
    await expect(exec({ kind: 'mystery', payload: {} })).rejects.toThrow(/no handler/i)
  })
})
```

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement**

`lib/shared/job-queue/executor.ts`:

```ts
import type { Job, JobExecutor } from './types'

export type Handlers = Record<string, (payload: any) => Promise<void>>

export function buildJobExecutor(handlers: Handlers): JobExecutor {
  return async (job: Job) => {
    const handler = handlers[job.kind]
    if (!handler) throw new Error(`no handler for job kind: ${job.kind}`)
    await handler(job.payload)
  }
}
```

- [ ] **Step 4: Run, expect PASS. Commit.**

```bash
git add lib/shared/job-queue/executor.ts \
        __tests__/lib/shared/job-queue/executor.test.ts
git commit -m "feat(job-queue): kind-based dispatcher"
```

---

## Task 8: Wire all the adapters in `container.ts`

**Files:**
- Modify: `lib/shared/container.ts`

This is the integration step — replace each no-op with the real adapter.

- [ ] **Step 1: Add new imports at the top of `container.ts`**

```ts
import { PdfParseClient } from './clients/pdf.client'
import { DrizzleExtractionBacklogRepository } from '../contexts/ingestion/repositories/extraction-backlog.repository.drizzle'
import { DrizzleExtractionVersionRepository } from '../contexts/ingestion/repositories/extraction-version.repository.drizzle'
import { buildJobExecutor } from './job-queue/executor'
```

- [ ] **Step 2: Construct the new repos and pdf client (right after `const docRepo = ...`)**

```ts
const extractionVersionRepo = new DrizzleExtractionVersionRepository(db)
const extractionBacklogRepo = new DrizzleExtractionBacklogRepository(db)
const pdfClient = new PdfParseClient()
```

- [ ] **Step 3: Replace the `extractionService` construction**

The blob URL scheme is `minio://<sha256>` in dev (see `S3CompatBlobClient.upload`). `extractText` needs to derive the key from the URL. Replace lines 85-92:

```ts
const extractionService = new ExtractionService(
  classificationService,
  docRepo,
  getExtractor,
  // extractText: download from blob, parse PDF
  async (blobUrl: string) => {
    // Blob URLs from S3CompatBlobClient look like "minio://<key>" or http(s) URL.
    // Extract the SHA-256 key.
    const key = blobUrl.replace(/^minio:\/\//, '').replace(/^https?:\/\/[^/]+\/[^/]+\//, '')
    const buf = await blob.download(key)
    return pdfClient.extractText(buf)
  },
  // onExtractionCompleted: write extraction_versions, then dispatch by extractor key
  async (documentId, extractorKey, result) => {
    const v = await extractionVersionRepo.create({
      documentId,
      extractorKey,
      extractorVersion: '1',
      modelUsed: process.env.LLM_MODEL_EXTRACTOR ?? null,
      status: result.status,
      rawOutputJson: 'data' in result ? result.data : null,
      confidenceScore: 'confidence' in result ? result.confidence : null,
    })
    if (extractorKey === 'form_106' && result.status === 'ok') {
      const doc = await docRepo.findById(documentId)
      if (!doc) return
      await financeService.storeForm106Extraction({
        userId: doc.userId,
        documentId,
        extractionVersionId: v.id,
        data: result.data as any,
      })
    }
  },
  // onBacklogCreated: insert into extraction_backlog
  async (documentId, reason) => {
    const doc = await docRepo.findById(documentId)
    if (!doc) return
    await extractionBacklogRepo.create({
      userId: doc.userId,
      documentId,
      sha256: doc.sha256,
      suggestedFormKey: null,
      classifierOutput: { reason },
      textExcerptRedacted: '',
      userDescription: null,
    })
  },
)
```

- [ ] **Step 4: Wire the real job executor**

Replace lines 50-52 in `container.ts`:

```ts
const jobQueue = new WaitUntilJobQueue(
  buildJobExecutor({
    'extract-document': async (payload: { documentId: string; userId: string; hint?: string }) => {
      logger.info({ kind: 'extract-document', documentId: payload.documentId }, 'job:start')
      const result = await extractionService.processDocument(
        payload.documentId,
        payload.userId,
        payload.hint,
      )
      logger.info({ documentId: payload.documentId, status: result.status }, 'job:complete')
    },
  }),
)
```

⚠️ Order issue: `jobQueue` is built *before* `extractionService` exists. Refactor: declare `let extractionService: ExtractionService` first, then build `jobQueue` with a closure that reads from the outer scope, then assign `extractionService` later. Cleaner alternative — move `jobQueue` construction down after `extractionService`:

```ts
// (after extractionService is constructed)
const jobQueue: IJobQueue = new WaitUntilJobQueue(buildJobExecutor({ ... }))
```

That requires also moving the `jobQueue` type into the `Container` type assignment. Verify the upload route still gets a job queue from the container — it does, via `getContainer().jobQueue`.

- [ ] **Step 5: Run typecheck**

Run: `pnpm typecheck`
Expected: no errors. If errors come from the FinanceService's `data` shape, cast as `any` for now — schema validation already happened in the extractor.

- [ ] **Step 6: Run all unit tests**

Run: `pnpm test`
Expected: all 38+ existing tests still pass.

- [ ] **Step 7: Commit**

```bash
git commit -am "feat(container): wire extractText, onExtractionCompleted, onBacklogCreated, real job executor"
```

---

## Task 9: Manual smoke — upload, watch the executor run

**Files:** none (this is a verification gate before agent work)

- [ ] **Step 1: Restart dev server inside the devcontainer**

```bash
docker exec finance_devcontainer-app-1 sh -c "pkill -f 'next-server' 2>/dev/null; pkill -f 'pnpm dev' 2>/dev/null; sleep 1"
docker exec -d finance_devcontainer-app-1 sh -c "cd /workspace && nohup pnpm dev >/tmp/next-dev.log 2>&1 &"
until docker exec finance_devcontainer-app-1 sh -c 'grep -q "Ready in" /tmp/next-dev.log'; do sleep 2; done
```

- [ ] **Step 2: Upload a real Form 106 PDF**

If the user has a real 106 — copy it into `/tmp` on the Mac, then:

```bash
curl -sS -X POST -F file=@/tmp/REAL_FORM_106.pdf -w "\nHTTP %{http_code}\n" http://localhost:3000/api/v1/upload
```

Otherwise use the synthetic fixture (won't classify as 106, but exercises the pipe):

```bash
curl -sS -X POST -F file=@__tests__/fixtures/sample.pdf -w "\nHTTP %{http_code}\n" http://localhost:3000/api/v1/upload
```

- [ ] **Step 3: Tail the dev log to watch the job run**

```bash
docker exec finance_devcontainer-app-1 tail -f /tmp/next-dev.log
```

Expected: lines for `job:start` → classifier call → extractor call → `job:complete`. If extractor classifies as 106 with confidence ≥ 0.7, you should see income_events written. Verify with:

```bash
docker exec -e PGPASSWORD=dev finance_devcontainer-db-1 psql -U dev -d finance \
  -c "SELECT kind, amount_minor, employer FROM income_events ORDER BY created_at DESC LIMIT 10;"
```

- [ ] **Step 4: If anything fails — diagnose, fix, re-run**

Most likely failure modes:
- PDF was image-based → extractText returns '' → classifier confidence low → row in `extraction_backlog`. That's correct behavior; flag to user.
- LLM call fails (NVIDIA endpoint or auth) → check env vars, model names. Don't retry blindly.
- Form 106 schema mismatch → check `financeService.storeForm106Extraction` input shape vs the extractor's output.

- [ ] **Step 5: Commit a progress note (no code change)**

Skip if nothing to commit. If we tweaked any error handling, commit it.

---

## Task 10: Upgrade `ai` package to v5 to unblock the chat route

**Files:**
- Modify: `package.json`

Today: `ai@^4.3.19` + `@ai-sdk/openai@^3.0.53` + `@ai-sdk/react@^2.0.181`. These don't agree on the model object shape — that's why `chat/route.ts:35` casts to `as any` and throws at runtime.

- [ ] **Step 1: Upgrade**

```bash
pnpm add ai@^5
```

- [ ] **Step 2: Verify types**

```bash
pnpm typecheck
```

Expected: errors at `app/api/v1/chat/route.ts:35` because `streamText` v5 has a slightly different return shape. Will be addressed in Task 12. For now, the goal is just that `streamText({ model: provider(...) })` accepts the model without `as any`.

- [ ] **Step 3: Commit**

```bash
git commit -am "chore(deps): upgrade ai to v5 to align with @ai-sdk/* providers"
```

---

## Task 11: Build the minimal agent runtime

**Files:**
- Create: `lib/contexts/agent/runtime/agent.ts`
- Test: `__tests__/lib/contexts/agent/runtime/agent.test.ts`

Minimal v0 — bridge between AI SDK v5 native tool-calling and the existing `ToolDefinition` shape.

- [ ] **Step 1: Failing test (mock the model)**

```ts
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { runAgentTurn } from '@/lib/contexts/agent/runtime/agent'

describe('runAgentTurn', () => {
  it('calls the model with system prompt + user message and returns a stream', async () => {
    const fakeStream = vi.fn().mockReturnValue({
      toAIStreamResponse: () => new Response('ok'),
      // v5 method name is `toUIMessageStreamResponse` — adjust per actual API
    })
    const result = await runAgentTurn({
      userId: 'u-1',
      conversationId: 'c-1',
      channel: 'web',
      message: 'what was my gross salary?',
      tools: [],
      streamText: fakeStream as any,
      systemPrompt: 'you are a planner',
    })
    expect(result).toBeInstanceOf(Response)
    expect(fakeStream).toHaveBeenCalledWith(expect.objectContaining({
      system: 'you are a planner',
    }))
  })
})
```

⚠️ The exact method name (`toAIStreamResponse` vs `toUIMessageStreamResponse`) depends on AI SDK v5 final API. After Task 10 lands, check `node_modules/ai/dist/index.d.ts` — search for the streaming Response method on `streamText`'s return type — and adjust.

- [ ] **Step 2: Run, FAIL.**

- [ ] **Step 3: Implement**

`lib/contexts/agent/runtime/agent.ts`:

```ts
import { streamText, tool as aiTool } from 'ai'
import type { LanguageModel } from 'ai'
import type { ToolDefinition } from '@/lib/contexts/agent/tools/types'

type RunInput = {
  userId: string
  conversationId: string
  channel: 'web' | 'tg'
  message: string
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
  tools: ToolDefinition[]
  model: LanguageModel
  systemPrompt: string
}

/** Convert internal ToolDefinition[] to AI SDK v5 tool record */
function toAITools(defs: ToolDefinition[], context: { userId: string }) {
  const out: Record<string, ReturnType<typeof aiTool>> = {}
  for (const d of defs) {
    out[d.name] = aiTool({
      description: d.description,
      parameters: d.schema as any,
      execute: async (args: unknown) => d.execute(args, context),
    })
  }
  return out
}

export async function runAgentTurn(input: RunInput): Promise<Response> {
  const messages = [
    ...(input.history ?? []),
    { role: 'user' as const, content: input.message },
  ]
  const result = streamText({
    model: input.model,
    system: input.systemPrompt,
    messages,
    tools: toAITools(input.tools, { userId: input.userId }),
    maxSteps: 5, // allow tool round-trips
  })
  return result.toUIMessageStreamResponse() // verify method name matches AI SDK v5
}
```

- [ ] **Step 4: Run, expect PASS. Commit.**

```bash
git add lib/contexts/agent/runtime/agent.ts \
        __tests__/lib/contexts/agent/runtime/agent.test.ts
git commit -m "feat(agent): minimal runAgentTurn — AI SDK v5 streamText with tool calling"
```

---

## Task 12: Wire the agent into `/api/v1/chat`

**Files:**
- Create: `lib/contexts/agent/services/agent.service.ts`
- Modify: `app/api/v1/chat/route.ts`
- Modify: `lib/shared/container.ts` (register agent service + tools)

- [ ] **Step 1: AgentService — wires tools to repos and runs the agent**

```ts
// lib/contexts/agent/services/agent.service.ts
import type { LanguageModel } from 'ai'
import type { IDocumentRepository } from '@/lib/contexts/ingestion/repositories/document.repository'
import type { IIncomeRepository } from '@/lib/contexts/finance/repositories/income.repository'
import { createCiteDocumentTool } from '@/lib/contexts/agent/tools/cite-document'
import { createGetDocumentExcerptTool } from '@/lib/contexts/agent/tools/get-document-excerpt'
import { createQueryEventsTool } from '@/lib/contexts/agent/tools/query-events'
import { runAgentTurn } from '@/lib/contexts/agent/runtime/agent'

const SYSTEM_PROMPT = `אתה יועץ פיננסי מקצועי. ענה בעברית.
- ציין מקור (cite_document) בכל פעם שאתה משתמש במספר ממסמך.
- אל תמציא נתונים — אם אין לך אותם, השתמש ב-query_events לשליפת אירועי הכנסה.
- הצע לראות את המסמך המקורי כשרלוונטי.`

export class AgentService {
  constructor(private deps: {
    docRepo: IDocumentRepository
    incomeRepo: IIncomeRepository
    model: LanguageModel
  }) {}

  async chat(input: { userId: string; conversationId: string; channel: 'web'|'tg'; message: string }) {
    const tools = [
      createCiteDocumentTool(),
      createGetDocumentExcerptTool({
        getDocument: async (id, userId) => {
          const d = await this.deps.docRepo.findById(id)
          if (!d || d.userId !== userId) throw new Error('not found')
          return {
            id: d.id, title: d.originalFilename, docType: d.detectedDocType ?? null,
            uploadedAt: d.uploadedAt.toISOString(),
          }
        },
      }),
      createQueryEventsTool({
        queryIncomeEvents: async (userId, filter) => {
          const events = await this.deps.incomeRepo.findByUserId(userId, filter)
          return events.map(e => ({
            id: e.id, kind: e.kind, amountMinor: e.amountMinor, currency: e.currency,
            eventDate: e.eventDate,
          }))
        },
      }),
    ]

    return runAgentTurn({
      ...input,
      tools,
      model: this.deps.model,
      systemPrompt: SYSTEM_PROMPT,
    })
  }
}
```

NB: this assumes `IIncomeRepository.findByUserId(userId, { kind?, year? })` exists. Check; if not, add it as part of this task (small, follows the same Drizzle pattern).

- [ ] **Step 2: Wire into the container**

In `container.ts`, add at the bottom of `getContainer()`:

```ts
const llmModel = (await import('./clients/llm-ai-sdk')).getLiteLLMProvider()(
  env.LLM_MODEL_PLANNER,
)
const agentService = new AgentService({ docRepo, incomeRepo, model: llmModel })
```

Add `agentService` to the `Container` type. Note: `getContainer` becomes `async` if we use a top-level `await import`; alternative is to import statically (preferred — avoid top-level dynamic imports here):

```ts
import { getLiteLLMProvider } from './clients/llm-ai-sdk'
// …
const llmModel = getLiteLLMProvider()(env.LLM_MODEL_PLANNER)
```

- [ ] **Step 3: Replace `/api/v1/chat/route.ts` body**

```ts
import { NextResponse } from 'next/server'
import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'
import { generateTraceId } from '@/lib/shared/telemetry/trace'
import { errorResponse } from '@/lib/shared/types/result'

export async function POST(req: Request) {
  const requestId = generateTraceId()
  const userId = await getClerkUserId()
  if (!userId) {
    return NextResponse.json(
      errorResponse({ code: 'UNAUTHORIZED', message: 'Authentication required' }, requestId),
      { status: 401 },
    )
  }
  const { messages } = await req.json()
  const last = messages?.[messages.length - 1]
  const message = typeof last?.content === 'string'
    ? last.content
    : (last?.parts?.map((p: any) => p.type === 'text' ? p.text : '').join('') ?? '')

  const container = getContainer()
  const internal = await container.identityService.getUserByClerkId(userId)
  if (!internal) {
    return NextResponse.json(
      errorResponse({ code: 'NOT_FOUND', message: 'User not found' }, requestId),
      { status: 404 },
    )
  }
  return container.agentService.chat({
    userId: internal.id,
    conversationId: 'web',  // Phase 1 doesn't persist conversations yet — see Phase 2
    channel: 'web',
    message,
  })
}
```

- [ ] **Step 4: Run typecheck + tests**

```bash
pnpm typecheck && pnpm test
```

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(agent): wire AgentService into /api/v1/chat with citation tools"
```

---

## Task 13: End-to-end verification

**Files:** none (uses the existing Playwright smoke test we built earlier this session, extended)

- [ ] **Step 1: Restart dev server**

```bash
docker exec finance_devcontainer-app-1 sh -c "pkill -f 'next-server' 2>/dev/null; sleep 1"
docker exec -d finance_devcontainer-app-1 sh -c "cd /workspace && nohup pnpm dev >/tmp/next-dev.log 2>&1 &"
until docker exec finance_devcontainer-app-1 sh -c 'grep -q "Ready in" /tmp/next-dev.log'; do sleep 2; done
```

- [ ] **Step 2: Upload a real Form 106 (or a hand-crafted text PDF that mimics one)**

If the user has a real 106 saved at `/tmp/106.pdf`:

```bash
curl -sS -X POST -F file=@/tmp/106.pdf http://localhost:3000/api/v1/upload | jq
```

Otherwise create a fake one with the right keywords:

```bash
node -e "
const PDFDocument = require('pdfkit');
const fs = require('fs');
const doc = new PDFDocument();
doc.pipe(fs.createWriteStream('/tmp/fake-106.pdf'));
doc.fontSize(12).text('טופס 106 — שנת מס 2025');
doc.text('שכר ברוטו: 480000 ₪');
doc.text('ניכוי מס הכנסה: 95000 ₪');
doc.end();
" && curl -sS -X POST -F file=@/tmp/fake-106.pdf http://localhost:3000/api/v1/upload | jq
```

- [ ] **Step 3: Wait ~5s, then verify the DB**

```bash
docker exec -e PGPASSWORD=dev finance_devcontainer-db-1 psql -U dev -d finance \
  -c "SELECT kind, amount_minor, source_doc_id FROM income_events
      WHERE user_id = (SELECT id FROM users WHERE clerk_user_id='user_dev_bypass_smoke')
      ORDER BY created_at DESC LIMIT 5;"
```

Expected: at least one `salary` row with `amount_minor = 48000000` (₪480,000 in agorot).

- [ ] **Step 4: Drive the chat via Playwright and assert citation in the response**

Add to `/tmp/finance-pw/smoke.py`:

```python
# 4) Chat E2E
ctx = browser.new_context(viewport={"width": 1440, "height": 900})
page = ctx.new_page()
page.goto(f"{BASE}/chat", wait_until="networkidle")
page.locator('input[placeholder*="שאל"]').fill("מה היה השכר ברוטו שלי השנה?")
page.locator('button[type="submit"]').click()
# Wait for assistant reply
page.wait_for_function("""
  () => document.querySelectorAll('[data-role="assistant"]').length > 0
""", timeout=30000)
reply_text = page.locator('[data-role="assistant"]').last.inner_text()
print(f"\n=== CHAT REPLY ===\n{reply_text}\n")
assert "480" in reply_text or "48000" in reply_text, "expected the gross salary number in reply"
ctx.close()
```

⚠️ The `data-role="assistant"` selector requires the `MessageBubble` component to set that attribute. If it doesn't, either add it (1-line edit to `components/chat/message-bubble.tsx`) or change the selector to whatever the component does emit.

Run:

```bash
/tmp/pw-venv/bin/python /tmp/finance-pw/smoke.py
```

- [ ] **Step 5: Commit the smoke updates and the data-role attribute (if added)**

```bash
git commit -am "test(e2e): chat round-trip — upload 106, ask about salary, expect cited number"
```

---

## Self-review checklist

Spec coverage for Phase 1 exit criterion ("upload 106 → ask about salary → cited answer"):
- ✅ Real PDF text extraction → Task 3, 4
- ✅ Real classifier model env binding → Task 1
- ✅ Real extractor model env binding → Task 2
- ✅ ExtractionVersion persistence → Task 5
- ✅ Backlog persistence → Task 6
- ✅ Real job dispatch → Task 7
- ✅ Adapters wired in container → Task 8
- ✅ Chat path through real agent runtime → Tasks 10-12
- ✅ Tools available: `cite_document`, `get_document_excerpt`, `query_events` → Task 12
- ✅ E2E proof → Task 13

Out of scope (explicitly): OCR, RLS, pgcrypto, usage_events recorder, Sentry init, anomaly engine, Mem0 wiring, second extractor, /admin/backlog UI, conversation persistence (`conversations`/`messages` tables exist but writes are deferred to Phase 1.5 since they're not on the exit-criterion path).

Placeholder scan:
- No "TBD" or "implement later"
- All code blocks contain real code
- No "similar to Task N" — code is repeated where needed

Type consistency:
- `IExtractionVersionRepository.create` returns `ExtractionVersion` — used in container Task 8
- `IExtractionBacklogRepository.create` returns `{id}` — used in onBacklogCreated Task 8
- `runAgentTurn` returns `Response` — used by route handler Task 12
- `ToolDefinition.execute(args, {userId})` matches both v0 tools and the AI SDK v5 wrapper

Risks I'm flagging up front:
- **AI SDK v5 method names**: I named `toUIMessageStreamResponse` from memory of v5; verify against `node_modules/ai/dist/index.d.ts` after Task 10.
- **Hebrew PDF parsing**: `pdf-parse` handles unicode but font/encoding edge cases on Israeli employer PDFs may yield empty text → falls into the backlog path, which is correct behavior. If empty text is the *common* case, we need OCR — out of scope here, surface to the user.
- **Container ordering**: `jobQueue` references `extractionService` which references `financeService` etc. We move `jobQueue` after `extractionService` in Task 8 — verify nothing earlier in the file uses `jobQueue`.

---

**Plan complete.** Two execution options:

1. **Subagent-Driven (recommended)** — fresh subagent per task, review between tasks, fast iteration. Good for catching mistakes early.
2. **Inline Execution** — execute tasks in this session, batch with checkpoints. Faster end-to-end but harder to backtrack.

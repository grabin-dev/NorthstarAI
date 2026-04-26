import { describe, expect, it } from 'vitest'
import { serverEnvSchema } from '@/lib/shared/env'

const validEnv = {
	DATABASE_URL: 'postgresql://user:pass@localhost:5432/finance',
	CLERK_SECRET_KEY: 'test-clerk-secret-key',
	CLERK_WEBHOOK_SECRET: 'test-webhook-secret',
	NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'test-clerk-publishable-key',
	LITELLM_BASE_URL: 'https://litellm.example.com',
	LITELLM_API_KEY: 'test-litellm-api-key',
	LLM_MODEL_PLANNER: 'gpt-4o',
	LLM_MODEL_EXTRACTOR: 'gpt-4o-mini',
	LLM_MODEL_VISION: 'gpt-4o',
	LLM_MODEL_FAST: 'gpt-4o-mini',
	LLM_MODEL_EMBEDDING: 'text-embedding-3-small',
	MEMORY_DRIVER: 'mem0_cloud' as const,
	BLOB_DRIVER: 'vercel' as const,
}

describe('serverEnvSchema', () => {
	it('validates required server vars', () => {
		const result = serverEnvSchema.safeParse(validEnv)
		expect(result.success).toBe(true)
		if (result.success) {
			expect(result.data.DATABASE_URL).toBe(validEnv.DATABASE_URL)
			expect(result.data.DATABASE_POOL_SIZE).toBe(20)
			expect(result.data.DEFAULT_JURISDICTION).toBe('IL')
			expect(result.data.S3_BUCKET).toBe('finance')
		}
	})

	it('rejects missing required vars', () => {
		const result = serverEnvSchema.safeParse({})
		expect(result.success).toBe(false)
	})

	it('validates BLOB_DRIVER enum', () => {
		const vercel = serverEnvSchema.safeParse({ ...validEnv, BLOB_DRIVER: 'vercel' })
		expect(vercel.success).toBe(true)

		const s3 = serverEnvSchema.safeParse({ ...validEnv, BLOB_DRIVER: 's3' })
		expect(s3.success).toBe(true)

		const gcs = serverEnvSchema.safeParse({ ...validEnv, BLOB_DRIVER: 'gcs' })
		expect(gcs.success).toBe(false)
	})
})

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
	INTERNAL_API_SECRET: z.string().min(1).default('dev-internal-secret'),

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

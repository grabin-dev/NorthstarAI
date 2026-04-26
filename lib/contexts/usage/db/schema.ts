import {
	bigint,
	bigserial,
	integer,
	jsonb,
	pgTable,
	text,
	timestamp,
	uuid,
} from 'drizzle-orm/pg-core'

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

import { integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { users } from '@/lib/contexts/identity/db/schema'

export const conversations = pgTable('conversations', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id),
	channel: text('channel').notNull(),
	startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
})

export const messages = pgTable('messages', {
	id: uuid('id').primaryKey().defaultRandom(),
	conversationId: uuid('conversation_id')
		.notNull()
		.references(() => conversations.id),
	role: text('role').notNull(),
	content: text('content').notNull(),
	parts: jsonb('parts'),
	toolCalls: jsonb('tool_calls'),
	tokensIn: integer('tokens_in'),
	tokensOut: integer('tokens_out'),
	model: text('model'),
	traceId: text('trace_id'),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const agentVfs = pgTable(
	'agent_vfs',
	{
		conversationId: uuid('conversation_id')
			.notNull()
			.references(() => conversations.id),
		path: text('path').notNull(),
		content: text('content').notNull(),
		metadata: jsonb('metadata'),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
	},
	(t) => [primaryKey({ columns: [t.conversationId, t.path] })],
)

export const agentTodos = pgTable('agent_todos', {
	id: uuid('id').primaryKey().defaultRandom(),
	conversationId: uuid('conversation_id')
		.notNull()
		.references(() => conversations.id),
	ord: integer('ord').notNull(),
	text: text('text').notNull(),
	status: text('status').notNull().default('pending'),
	result: jsonb('result'),
})

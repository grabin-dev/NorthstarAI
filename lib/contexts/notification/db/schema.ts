import { date, index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { users } from '@/lib/contexts/identity/db/schema'

export const expectedForms = pgTable('expected_forms', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id),
	formKey: text('form_key').notNull(),
	dueBy: date('due_by').notNull(),
	period: text('period').notNull(),
	status: text('status').notNull().default('expected'),
})

export const alerts = pgTable(
	'alerts',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id),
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
	},
	(t) => [index('alerts_user_severity_idx').on(t.userId, t.severity)],
)

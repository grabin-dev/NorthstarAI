import { and, desc, eq } from 'drizzle-orm'
import type { DrizzleClient } from '@/lib/shared/db/client'
import { conversations, messages } from '../db/schema'
import type { IConversationRepository } from './conversation.repository'

export class DrizzleConversationRepository implements IConversationRepository {
	constructor(private readonly db: DrizzleClient) {}

	async findOrCreate(
		userId: string,
		channel: 'web' | 'tg',
	): Promise<{ id: string }> {
		// Look for the most recent conversation for this user+channel
		const rows = await this.db
			.select({ id: conversations.id })
			.from(conversations)
			.where(
				and(
					eq(conversations.userId, userId),
					eq(conversations.channel, channel),
				),
			)
			.orderBy(desc(conversations.startedAt))
			.limit(1)

		if (rows[0]) {
			return { id: rows[0].id }
		}

		const inserted = await this.db
			.insert(conversations)
			.values({ userId, channel })
			.returning({ id: conversations.id })

		return { id: inserted[0]!.id }
	}

	async addMessage(
		conversationId: string,
		role: 'user' | 'assistant',
		content: string,
	): Promise<{ id: string }> {
		const rows = await this.db
			.insert(messages)
			.values({ conversationId, role, content })
			.returning({ id: messages.id })

		return { id: rows[0]!.id }
	}

	async getRecentMessages(
		conversationId: string,
		limit = 50,
	): Promise<Array<{ role: string; content: string }>> {
		const rows = await this.db
			.select({ role: messages.role, content: messages.content })
			.from(messages)
			.where(eq(messages.conversationId, conversationId))
			.orderBy(desc(messages.createdAt))
			.limit(limit)

		// Rows come newest-first; reverse so the array is chronological
		return rows.reverse()
	}
}

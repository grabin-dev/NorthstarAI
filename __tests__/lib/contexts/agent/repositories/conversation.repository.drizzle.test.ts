import { randomUUID } from 'node:crypto'
import { desc, eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { conversations, messages } from '@/lib/contexts/agent/db/schema'
import { DrizzleConversationRepository } from '@/lib/contexts/agent/repositories/conversation.repository.drizzle'
import { users } from '@/lib/contexts/identity/db/schema'
import { getDrizzle } from '@/lib/shared/db/client'

const DATABASE_URL = process.env.DATABASE_URL

describe.skipIf(!DATABASE_URL)('DrizzleConversationRepository', () => {
	const db = DATABASE_URL ? getDrizzle(DATABASE_URL) : (null as never)
	const repo = DATABASE_URL ? new DrizzleConversationRepository(db) : (null as never)

	let testUserId: string

	beforeAll(async () => {
		// Create a test user to satisfy FK constraints
		const [user] = await db
			.insert(users)
			.values({
				clerkUserId: `test_clerk_${randomUUID()}`,
				email: `test-${randomUUID()}@example.com`,
			})
			.returning()
		testUserId = user!.id
	})

	beforeEach(async () => {
		// Clean up messages first (FK), then conversations for this test user
		const userConvos = await db
			.select({ id: conversations.id })
			.from(conversations)
			.where(eq(conversations.userId, testUserId))

		for (const c of userConvos) {
			await db.delete(messages).where(eq(messages.conversationId, c.id))
		}
		await db.delete(conversations).where(eq(conversations.userId, testUserId))
	})

	afterAll(async () => {
		// Clean up the test user's conversations and the user itself
		const userConvos = await db
			.select({ id: conversations.id })
			.from(conversations)
			.where(eq(conversations.userId, testUserId))

		for (const c of userConvos) {
			await db.delete(messages).where(eq(messages.conversationId, c.id))
		}
		await db.delete(conversations).where(eq(conversations.userId, testUserId))
		await db.delete(users).where(eq(users.id, testUserId))
	})

	describe('findOrCreate', () => {
		it('creates a new conversation when none exists', async () => {
			const result = await repo.findOrCreate(testUserId, 'web')

			expect(result.id).toBeDefined()
			expect(typeof result.id).toBe('string')

			// Verify it was actually persisted
			const rows = await db
				.select()
				.from(conversations)
				.where(eq(conversations.id, result.id))
			expect(rows).toHaveLength(1)
			expect(rows[0]!.channel).toBe('web')
			expect(rows[0]!.userId).toBe(testUserId)
		})

		it('returns existing conversation on second call', async () => {
			const first = await repo.findOrCreate(testUserId, 'web')
			const second = await repo.findOrCreate(testUserId, 'web')

			expect(first.id).toBe(second.id)
		})

		it('creates separate conversations for different channels', async () => {
			const web = await repo.findOrCreate(testUserId, 'web')
			const tg = await repo.findOrCreate(testUserId, 'tg')

			expect(web.id).not.toBe(tg.id)
		})
	})

	describe('addMessage', () => {
		it('inserts a user message', async () => {
			const conv = await repo.findOrCreate(testUserId, 'web')
			const msg = await repo.addMessage(conv.id, 'user', 'Hello')

			expect(msg.id).toBeDefined()

			const rows = await db
				.select()
				.from(messages)
				.where(eq(messages.id, msg.id))
			expect(rows).toHaveLength(1)
			expect(rows[0]!.role).toBe('user')
			expect(rows[0]!.content).toBe('Hello')
			expect(rows[0]!.conversationId).toBe(conv.id)
		})

		it('inserts an assistant message', async () => {
			const conv = await repo.findOrCreate(testUserId, 'web')
			const msg = await repo.addMessage(conv.id, 'assistant', 'Hi there!')

			const rows = await db
				.select()
				.from(messages)
				.where(eq(messages.id, msg.id))
			expect(rows[0]!.role).toBe('assistant')
			expect(rows[0]!.content).toBe('Hi there!')
		})
	})

	describe('getRecentMessages', () => {
		it('returns messages in chronological order', async () => {
			const conv = await repo.findOrCreate(testUserId, 'web')
			await repo.addMessage(conv.id, 'user', 'First')
			await repo.addMessage(conv.id, 'assistant', 'Second')
			await repo.addMessage(conv.id, 'user', 'Third')

			const recent = await repo.getRecentMessages(conv.id)

			expect(recent).toHaveLength(3)
			expect(recent[0]!.role).toBe('user')
			expect(recent[0]!.content).toBe('First')
			expect(recent[1]!.role).toBe('assistant')
			expect(recent[1]!.content).toBe('Second')
			expect(recent[2]!.role).toBe('user')
			expect(recent[2]!.content).toBe('Third')
		})

		it('respects the limit parameter', async () => {
			const conv = await repo.findOrCreate(testUserId, 'web')
			await repo.addMessage(conv.id, 'user', 'One')
			await repo.addMessage(conv.id, 'assistant', 'Two')
			await repo.addMessage(conv.id, 'user', 'Three')
			await repo.addMessage(conv.id, 'assistant', 'Four')

			const recent = await repo.getRecentMessages(conv.id, 2)

			// Should get the 2 most recent messages (newest first from DB, reversed)
			expect(recent).toHaveLength(2)
			expect(recent[0]!.content).toBe('Three')
			expect(recent[1]!.content).toBe('Four')
		})

		it('returns empty array for conversation with no messages', async () => {
			const conv = await repo.findOrCreate(testUserId, 'web')
			const recent = await repo.getRecentMessages(conv.id)

			expect(recent).toEqual([])
		})
	})
})

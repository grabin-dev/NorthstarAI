import { eq } from 'drizzle-orm'
import type { DrizzleClient } from '@/lib/shared/db/client'
import { users } from '../db/schema'
import type { CreateUserInput, User } from '../domain/types'
import type { IUserRepository } from './user.repository'

function rowToUser(row: typeof users.$inferSelect): User {
	return {
		id: row.id,
		clerkUserId: row.clerkUserId,
		email: row.email,
		tgUserId: row.tgUserId ?? null,
		locale: row.locale,
		jurisdiction: row.jurisdiction as User['jurisdiction'],
		role: row.role as User['role'],
		onboardingState: (row.onboardingState ?? {}) as Record<string, unknown>,
		createdAt: row.createdAt,
		deletedAt: row.deletedAt ?? null,
	}
}

export class DrizzleUserRepository implements IUserRepository {
	constructor(private readonly db: DrizzleClient) {}

	async findByClerkId(clerkUserId: string): Promise<User | null> {
		const rows = await this.db
			.select()
			.from(users)
			.where(eq(users.clerkUserId, clerkUserId))
			.limit(1)
		const row = rows[0]
		return row ? rowToUser(row) : null
	}

	async findByTgUserId(tgUserId: string): Promise<User | null> {
		const rows = await this.db
			.select()
			.from(users)
			.where(eq(users.tgUserId, tgUserId))
			.limit(1)
		const row = rows[0]
		return row ? rowToUser(row) : null
	}

	async findById(id: string): Promise<User | null> {
		const rows = await this.db
			.select()
			.from(users)
			.where(eq(users.id, id))
			.limit(1)
		const row = rows[0]
		return row ? rowToUser(row) : null
	}

	async create(input: CreateUserInput): Promise<User> {
		const rows = await this.db
			.insert(users)
			.values({
				clerkUserId: input.clerkUserId,
				email: input.email,
				...(input.locale !== undefined ? { locale: input.locale } : {}),
				...(input.jurisdiction !== undefined ? { jurisdiction: input.jurisdiction } : {}),
			})
			.returning()
		return rowToUser(rows[0]!)
	}

	async setTgUserId(userId: string, tgUserId: string): Promise<void> {
		await this.db.update(users).set({ tgUserId }).where(eq(users.id, userId))
	}

	async updateOnboardingState(userId: string, state: Record<string, unknown>): Promise<void> {
		await this.db.update(users).set({ onboardingState: state }).where(eq(users.id, userId))
	}
}

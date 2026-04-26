import { and, eq } from 'drizzle-orm'
import type { DrizzleClient } from '@/lib/shared/db/client'
import { accounts } from '../db/schema'
import type { IAccountRepository } from './account.repository'

export class DrizzleAccountRepository implements IAccountRepository {
	constructor(private readonly db: DrizzleClient) {}

	async findOrCreate(params: {
		userId: string
		institution: string
		kind: string
		displayName: string
		currency: string
	}): Promise<{ id: string }> {
		const existing = await this.db
			.select({ id: accounts.id })
			.from(accounts)
			.where(
				and(
					eq(accounts.userId, params.userId),
					eq(accounts.institution, params.institution),
					eq(accounts.kind, params.kind),
				),
			)
			.limit(1)

		if (existing[0]) {
			return { id: existing[0].id }
		}

		const rows = await this.db
			.insert(accounts)
			.values({
				userId: params.userId,
				institution: params.institution,
				kind: params.kind,
				displayName: params.displayName,
				currency: params.currency,
			})
			.returning({ id: accounts.id })
		return { id: rows[0]!.id }
	}
}

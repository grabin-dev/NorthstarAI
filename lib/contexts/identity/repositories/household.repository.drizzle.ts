import type { DrizzleClient } from '@/lib/shared/db/client'
import { householdMembers, households } from '../db/schema'
import type { Household } from '../domain/types'
import type { IHouseholdRepository } from './household.repository'

function rowToHousehold(row: typeof households.$inferSelect): Household {
	return {
		id: row.id,
		name: row.name,
		defaultCurrency: row.defaultCurrency,
		defaultJurisdiction: row.defaultJurisdiction as Household['defaultJurisdiction'],
		createdAt: row.createdAt,
	}
}

export class DrizzleHouseholdRepository implements IHouseholdRepository {
	constructor(private readonly db: DrizzleClient) {}

	async createWithPrimaryMember(name: string, userId: string): Promise<Household> {
		const householdRows = await this.db
			.insert(households)
			.values({ name })
			.returning()
		const household = householdRows[0]!

		await this.db.insert(householdMembers).values({
			householdId: household.id,
			userId,
			role: 'primary',
		})

		return rowToHousehold(household)
	}
}

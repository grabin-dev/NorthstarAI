import type { Household } from '../domain/types'

export interface IHouseholdRepository {
	createWithPrimaryMember(name: string, userId: string): Promise<Household>
}

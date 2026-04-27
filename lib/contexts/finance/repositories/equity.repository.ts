export type CreateEquityGrantInput = {
	userId: string
	grantIdExternal: string | null
	instrument: string
	grantedAt: string // ISO date
	sharesTotal: bigint // × 10000
	taxTrack: string
	grantPriceUsdMinor?: bigint | null
	sourceDocId?: string | null
	extractionVersionId?: string | null
}

export type CreateVestingEventInput = {
	userId: string
	grantId: string
	eventDate: string // ISO date
	sharesVested: bigint // × 10000
	fmvUsdMinorAtVest: bigint
	fxIlsAtVest: string // numeric as string (Drizzle convention)
	sourceDocId?: string | null
	extractionVersionId?: string | null
}

export type EquityGrant = CreateEquityGrantInput & { id: string }

export type EquityHoldingRow = {
	grantId: string
	grantIdExternal: string | null
	instrument: string
	sharesVested: bigint // × 10000 — sum of vesting_events.shares_vested for the grant
}

export interface IEquityRepository {
	createGrant(input: CreateEquityGrantInput): Promise<EquityGrant>
	createVestingEvent(input: CreateVestingEventInput): Promise<{ id: string }>
	/**
	 * Returns the user's vested equity holdings, one row per grant, summing
	 * shares_vested across vesting_events. Sold shares are NOT subtracted at
	 * this layer (Phase 2 proper will join equity_transactions).
	 */
	listVestedHoldings(userId: string): Promise<EquityHoldingRow[]>
	findGrantByExternalId(
		userId: string,
		grantIdExternal: string,
	): Promise<EquityGrant | null>
}

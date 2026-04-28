export type CreateEquityGrantInput = {
	userId: string
	grantIdExternal: string | null
	instrument: string
	grantedAt: string // ISO date
	sharesTotal: bigint // × 10000
	taxTrack: string
	grantPriceUsdMinor?: bigint | null
	/** Section 102 trustee release date (ISO date), if known. */
	trusteeReleaseDate?: string | null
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

export type EquityGrantWithVested = EquityGrant & {
	/** Sum of vesting_events.shares_vested for this grant (x 10000). */
	sharesVested: bigint
}

export type EquityHoldingRow = {
	grantId: string
	grantIdExternal: string | null
	instrument: string
	sharesVested: bigint // × 10000 — sum of vesting_events.shares_vested for the grant
}

export type VestingEventRow = {
	id: string
	grantId: string
	eventDate: string
	sharesVested: bigint // x 10000
	fmvUsdMinorAtVest: bigint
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
	/** Returns all grants for a user, each enriched with total vested shares. */
	listGrants(userId: string): Promise<EquityGrantWithVested[]>
	findGrantByExternalId(userId: string, grantIdExternal: string): Promise<EquityGrant | null>
	/** Find a single grant by its internal UUID (for drill-down pages). */
	findGrantById(userId: string, grantId: string): Promise<EquityGrantWithVested | null>
	/** List vesting events for a specific grant. */
	listVestingEvents(grantId: string): Promise<VestingEventRow[]>
}

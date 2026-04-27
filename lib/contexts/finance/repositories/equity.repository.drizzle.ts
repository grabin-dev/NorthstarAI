import { and, eq, sql } from 'drizzle-orm'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import { equityGrants, vestingEvents } from '../db/schema'
import type {
	CreateEquityGrantInput,
	CreateVestingEventInput,
	EquityGrant,
	EquityHoldingRow,
	IEquityRepository,
} from './equity.repository'

export class DrizzleEquityRepository implements IEquityRepository {
	constructor(private db: NodePgDatabase<any>) {}

	async createGrant(input: CreateEquityGrantInput): Promise<EquityGrant> {
		const rows = await this.db
			.insert(equityGrants)
			.values({
				userId: input.userId,
				grantIdExternal: input.grantIdExternal,
				instrument: input.instrument,
				grantedAt: input.grantedAt,
				sharesTotal: input.sharesTotal,
				taxTrack: input.taxTrack,
				grantPriceUsdMinor: input.grantPriceUsdMinor ?? null,
				sourceDocId: input.sourceDocId ?? null,
				extractionVersionId: input.extractionVersionId ?? null,
			})
			.returning()
		const row = rows[0]
		if (!row) throw new Error('createGrant: insert returned no row')
		return {
			id: row.id,
			userId: row.userId,
			grantIdExternal: row.grantIdExternal,
			instrument: row.instrument,
			grantedAt: row.grantedAt,
			sharesTotal: row.sharesTotal,
			taxTrack: row.taxTrack,
			grantPriceUsdMinor: row.grantPriceUsdMinor,
			sourceDocId: row.sourceDocId,
			extractionVersionId: row.extractionVersionId,
		}
	}

	async createVestingEvent(input: CreateVestingEventInput): Promise<{ id: string }> {
		const rows = await this.db
			.insert(vestingEvents)
			.values({
				userId: input.userId,
				grantId: input.grantId,
				eventDate: input.eventDate,
				sharesVested: input.sharesVested,
				fmvUsdMinorAtVest: input.fmvUsdMinorAtVest,
				fxIlsAtVest: input.fxIlsAtVest,
				sourceDocId: input.sourceDocId ?? null,
				extractionVersionId: input.extractionVersionId ?? null,
			})
			.returning({ id: vestingEvents.id })
		const row = rows[0]
		if (!row) throw new Error('createVestingEvent: insert returned no row')
		return { id: row.id }
	}

	async listVestedHoldings(userId: string): Promise<EquityHoldingRow[]> {
		const rows = await this.db
			.select({
				grantId: equityGrants.id,
				grantIdExternal: equityGrants.grantIdExternal,
				instrument: equityGrants.instrument,
				sharesVested: sql<string>`coalesce(sum(${vestingEvents.sharesVested}), 0)`,
			})
			.from(equityGrants)
			.leftJoin(vestingEvents, eq(vestingEvents.grantId, equityGrants.id))
			.where(eq(equityGrants.userId, userId))
			.groupBy(equityGrants.id, equityGrants.grantIdExternal, equityGrants.instrument)
		return rows.map((r) => ({
			grantId: r.grantId,
			grantIdExternal: r.grantIdExternal,
			instrument: r.instrument,
			sharesVested: BigInt(r.sharesVested),
		}))
	}

	async findGrantByExternalId(
		userId: string,
		grantIdExternal: string,
	): Promise<EquityGrant | null> {
		const [row] = await this.db
			.select()
			.from(equityGrants)
			.where(
				and(eq(equityGrants.userId, userId), eq(equityGrants.grantIdExternal, grantIdExternal)),
			)
			.limit(1)
		if (!row) return null
		return {
			id: row.id,
			userId: row.userId,
			grantIdExternal: row.grantIdExternal,
			instrument: row.instrument,
			grantedAt: row.grantedAt,
			sharesTotal: row.sharesTotal,
			taxTrack: row.taxTrack,
			grantPriceUsdMinor: row.grantPriceUsdMinor,
			sourceDocId: row.sourceDocId,
			extractionVersionId: row.extractionVersionId,
		}
	}
}

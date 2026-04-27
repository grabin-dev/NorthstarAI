import { and, eq, gte, lt } from 'drizzle-orm'
import type { DrizzleClient } from '@/lib/shared/db/client'
import { incomeEvents } from '../db/schema'
import type { CreateIncomeEvent } from '../domain/types'
import type { IIncomeRepository } from './income.repository'

export class DrizzleIncomeRepository implements IIncomeRepository {
	constructor(private readonly db: DrizzleClient) {}

	async create(event: CreateIncomeEvent): Promise<{ id: string }> {
		const rows = await this.db
			.insert(incomeEvents)
			.values({
				userId: event.userId,
				eventDate: event.eventDate,
				kind: event.kind,
				amountMinor: event.amountMinor,
				currency: event.currency,
				employer: event.employer,
				sourceDocId: event.sourceDocId,
				extractionVersionId: event.extractionVersionId,
				sourceLabelHe: event.sourceLabelHe,
			})
			.returning({ id: incomeEvents.id })
		return { id: rows[0]!.id }
	}

	async findByUser(
		userId: string,
		filters?: { year?: number | undefined; kind?: string | undefined } | undefined,
	): Promise<
		Array<{
			id: string
			userId: string
			eventDate: string
			kind: string
			amountMinor: bigint
			currency: string
			employer: string | null
		}>
	> {
		const conditions = [eq(incomeEvents.userId, userId)]

		if (filters?.year !== undefined) {
			conditions.push(gte(incomeEvents.eventDate, `${filters.year}-01-01`))
			conditions.push(lt(incomeEvents.eventDate, `${filters.year + 1}-01-01`))
		}

		if (filters?.kind !== undefined) {
			conditions.push(eq(incomeEvents.kind, filters.kind))
		}

		const rows = await this.db
			.select({
				id: incomeEvents.id,
				userId: incomeEvents.userId,
				eventDate: incomeEvents.eventDate,
				kind: incomeEvents.kind,
				amountMinor: incomeEvents.amountMinor,
				currency: incomeEvents.currency,
				employer: incomeEvents.employer,
			})
			.from(incomeEvents)
			.where(and(...conditions))

		return rows.map((row) => ({
			id: row.id,
			userId: row.userId,
			eventDate: row.eventDate,
			kind: row.kind,
			amountMinor: row.amountMinor,
			currency: row.currency,
			employer: row.employer ?? null,
		}))
	}
}

import { and, eq, gte, lt } from 'drizzle-orm'
import type { DrizzleClient } from '@/lib/shared/db/client'
import { financialEvents } from '../db/schema'
import type { CreateFinancialEventInput, FinancialEvent } from '../domain/types'
import type { IFinancialEventRepository } from './financial-event.repository'

function rowToEvent(row: typeof financialEvents.$inferSelect): FinancialEvent {
	return {
		id: row.id,
		userId: row.userId,
		documentId: row.documentId,
		extractionVersionId: row.extractionVersionId,
		jurisdiction: row.jurisdiction,
		category: row.category,
		kind: row.kind,
		eventDate: row.eventDate,
		taxYear: row.taxYear,
		amountMinor: row.amountMinor,
		currency: row.currency,
		counterparty: row.counterparty,
		data: (row.data ?? {}) as Record<string, unknown>,
		schemaKey: row.schemaKey,
		schemaVersion: row.schemaVersion,
		labelKey: row.labelKey,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt,
	}
}

function toValues(input: CreateFinancialEventInput) {
	return {
		userId: input.userId,
		documentId: input.documentId,
		extractionVersionId: input.extractionVersionId,
		jurisdiction: input.jurisdiction,
		category: input.category,
		kind: input.kind,
		eventDate: input.eventDate,
		taxYear: input.taxYear,
		amountMinor: input.amountMinor,
		currency: input.currency,
		counterparty: input.counterparty,
		data: (input.data ?? {}) as object,
		schemaKey: input.schemaKey,
		schemaVersion: input.schemaVersion ?? 1,
		labelKey: input.labelKey,
	}
}

export class DrizzleFinancialEventRepository implements IFinancialEventRepository {
	constructor(private readonly db: DrizzleClient) {}

	async create(input: CreateFinancialEventInput): Promise<{ id: string }> {
		const rows = await this.db
			.insert(financialEvents)
			.values(toValues(input))
			.returning({ id: financialEvents.id })
		return { id: rows[0]!.id }
	}

	async createMany(inputs: CreateFinancialEventInput[]): Promise<{ ids: string[] }> {
		if (inputs.length === 0) return { ids: [] }
		const rows = await this.db
			.insert(financialEvents)
			.values(inputs.map(toValues))
			.returning({ id: financialEvents.id })
		return { ids: rows.map((r) => r.id) }
	}

	async findByUser(
		userId: string,
		filters?: {
			category?: string | undefined
			kind?: string | undefined
			year?: number | undefined
			jurisdiction?: string | undefined
		},
	): Promise<FinancialEvent[]> {
		const conditions = [eq(financialEvents.userId, userId)]

		if (filters?.category) {
			conditions.push(eq(financialEvents.category, filters.category))
		}
		if (filters?.kind) {
			conditions.push(eq(financialEvents.kind, filters.kind))
		}
		if (filters?.jurisdiction) {
			conditions.push(eq(financialEvents.jurisdiction, filters.jurisdiction))
		}
		if (filters?.year !== undefined) {
			conditions.push(gte(financialEvents.eventDate, `${filters.year}-01-01`))
			conditions.push(lt(financialEvents.eventDate, `${filters.year + 1}-01-01`))
		}

		const rows = await this.db
			.select()
			.from(financialEvents)
			.where(and(...conditions))

		return rows.map(rowToEvent)
	}

	async findByDocumentId(documentId: string): Promise<FinancialEvent[]> {
		const rows = await this.db
			.select()
			.from(financialEvents)
			.where(eq(financialEvents.documentId, documentId))

		return rows.map(rowToEvent)
	}
}

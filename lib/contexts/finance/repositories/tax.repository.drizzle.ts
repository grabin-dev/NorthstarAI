import type { DrizzleClient } from '@/lib/shared/db/client'
import { taxEvents } from '../db/schema'
import type { CreateTaxEvent } from '../domain/types'
import type { ITaxRepository } from './tax.repository'

export class DrizzleTaxRepository implements ITaxRepository {
	constructor(private readonly db: DrizzleClient) {}

	async create(event: CreateTaxEvent): Promise<{ id: string }> {
		const rows = await this.db
			.insert(taxEvents)
			.values({
				userId: event.userId,
				eventDate: event.eventDate,
				kind: event.kind,
				amountMinor: event.amountMinor,
				currency: event.currency,
				sourceDocId: event.sourceDocId,
				extractionVersionId: event.extractionVersionId,
			})
			.returning({ id: taxEvents.id })
		return { id: rows[0]!.id }
	}
}

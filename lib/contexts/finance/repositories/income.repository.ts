import type { CreateIncomeEvent } from '../domain/types'

export interface IIncomeRepository {
	create(event: CreateIncomeEvent): Promise<{ id: string }>
	findByUser(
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
	>
}

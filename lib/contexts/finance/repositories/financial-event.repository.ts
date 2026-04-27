import type { CreateFinancialEventInput, FinancialEvent } from '../domain/types'

export interface IFinancialEventRepository {
	create(input: CreateFinancialEventInput): Promise<{ id: string }>
	createMany(inputs: CreateFinancialEventInput[]): Promise<{ ids: string[] }>
	findByUser(
		userId: string,
		filters?: {
			category?: string | undefined
			kind?: string | undefined
			year?: number | undefined
			jurisdiction?: string | undefined
		},
	): Promise<FinancialEvent[]>
	findByDocumentId(documentId: string): Promise<FinancialEvent[]>
}

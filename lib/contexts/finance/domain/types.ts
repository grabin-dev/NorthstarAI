export type FinancialEvent = {
	id: string
	userId: string
	documentId: string | null
	extractionVersionId: string | null
	jurisdiction: string
	category: string
	kind: string
	eventDate: string
	taxYear: number | null
	amountMinor: bigint
	currency: string
	counterparty: string | null
	data: Record<string, unknown>
	schemaKey: string
	schemaVersion: number
	labelKey: string | null
	createdAt: Date
	updatedAt: Date
}

export type CreateFinancialEventInput = {
	userId: string
	documentId?: string | undefined
	extractionVersionId?: string | undefined
	jurisdiction: string
	category: string
	kind: string
	eventDate: string
	taxYear?: number | undefined
	amountMinor: bigint
	currency: string
	counterparty?: string | undefined
	data?: Record<string, unknown> | undefined
	schemaKey: string
	schemaVersion?: number | undefined
	labelKey?: string | undefined
}

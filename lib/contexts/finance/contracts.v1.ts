export interface IFinanceContract {
	storeForm106Extraction(input: {
		userId: string
		documentId: string
		extractionVersionId: string
		data: unknown
	}): Promise<void>
	queryIncomeEvents(
		userId: string,
		filters?: { year?: number | undefined },
	): Promise<
		Array<{
			kind: string
			amountMinor: bigint
			currency: string
			eventDate: string
			employer?: string | undefined
		}>
	>
}

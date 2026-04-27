export type CreateBacklogInput = {
	userId: string
	documentId: string
	sha256: string
	suggestedFormKey: string | null
	classifierOutput: unknown
	textExcerptRedacted: string
	userDescription: string | null
}

export interface IExtractionBacklogRepository {
	create(input: CreateBacklogInput): Promise<{ id: string }>
}

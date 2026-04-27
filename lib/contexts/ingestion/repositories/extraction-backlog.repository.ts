export type CreateBacklogInput = {
	userId: string
	documentId: string
	sha256: string
	suggestedFormKey: string | null
	classifierOutput: unknown
	textExcerptRedacted: string
	userDescription: string | null
}

export type BacklogItem = CreateBacklogInput & { id: string; createdAt: Date }

export interface IExtractionBacklogRepository {
	create(input: CreateBacklogInput): Promise<{ id: string }>
	listByUserId(userId: string): Promise<BacklogItem[]>
}

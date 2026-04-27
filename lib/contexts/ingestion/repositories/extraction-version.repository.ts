export type CreateExtractionVersionInput = {
	documentId: string
	extractorKey: string
	extractorVersion: string
	modelUsed: string | null
	status: 'ok' | 'partial' | 'needs_review' | 'failed'
	rawOutputJson: unknown
	confidenceScore: number | null
}

export type ExtractionVersion = CreateExtractionVersionInput & {
	id: string
	startedAt: Date
	finishedAt: Date | null
}

export interface IExtractionVersionRepository {
	create(input: CreateExtractionVersionInput): Promise<ExtractionVersion>
	findByDocumentId(documentId: string): Promise<ExtractionVersion[]>
}

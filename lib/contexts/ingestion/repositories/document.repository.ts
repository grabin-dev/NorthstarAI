import type { Document, IngestVia } from '../domain/types'

export type CreateDocumentInput = {
	userId: string
	sha256: string
	blobUrl: string
	mime: string
	originalFilename: string
	ingestedVia: IngestVia
}

export interface IDocumentRepository {
	findBySha256(userId: string, sha256: string): Promise<Document | null>
	create(input: CreateDocumentInput): Promise<Document>
	findById(id: string): Promise<Document | null>
	findByUserId(
		userId: string,
		opts?: { limit?: number | undefined; cursor?: string | undefined },
	): Promise<Document[]>
	updateClassification(id: string, docType: string, year: number | null): Promise<void>
}

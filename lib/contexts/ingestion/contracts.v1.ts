import type { Document } from './domain/types'

export interface IIngestionContract {
	listDocuments(
		userId: string,
		opts?: { limit?: number | undefined; cursor?: string | undefined },
	): Promise<Document[]>
	getDocument(documentId: string): Promise<Document | null>
	processDocument(
		documentId: string,
		userId: string,
		hint?: string | undefined,
	): Promise<{
		status: string
		extractorKey?: string | undefined
		data?: unknown
		confidence?: number | undefined
		reason?: string | undefined
	}>
}

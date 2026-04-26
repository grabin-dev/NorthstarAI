import { z } from 'zod'

export const IngestViaSchema = z.enum(['telegram', 'web', 'email', 'manual'])
export type IngestVia = z.infer<typeof IngestViaSchema>

export type Document = {
	id: string
	userId: string
	sha256: string
	blobUrl: string
	thumbnailBlobUrl: string | null
	mime: string
	originalFilename: string
	userFilename: string | null
	uploadedAt: Date
	ingestedVia: IngestVia
	detectedDocType: string | null
	detectedYear: number | null
	deletedAt: Date | null
}

export type ClassificationResult = {
	extractorKey: string
	confidence: number
	reason: string
}

export type ExtractionStatus = 'ok' | 'partial' | 'failed' | 'needs_review'

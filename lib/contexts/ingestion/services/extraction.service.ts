import type { ClassificationResult } from '../domain/types'
import type { ExtractorResult, IExtractor } from '../extractors/types'
import type { IDocumentRepository } from '../repositories/document.repository'

type Classifier = {
	classify(input: {
		documentId: string
		excerpt: string
		filename: string
		userId: string
		userHint?: string | undefined
	}): Promise<ClassificationResult>
}

export type ProcessDocumentResult =
	| {
			status: 'ok' | 'partial'
			extractorKey: string
			data: unknown
			confidence: number
	  }
	| {
			status: 'needs_review'
			extractorKey: string
			data: unknown
			reason: string
	  }
	| {
			status: 'failed'
			extractorKey: string
			reason: string
	  }
	| {
			status: 'backlog'
			reason: string
	  }

export class ExtractionService {
	constructor(
		private classifier: Classifier,
		private docRepo: IDocumentRepository,
		private getExtractor: (key: string) => IExtractor | undefined,
		private extractText: (blobUrl: string) => Promise<string>,
		private onExtractionCompleted: (
			documentId: string,
			extractorKey: string,
			result: ExtractorResult<unknown>,
		) => void | Promise<void>,
		private onBacklogCreated: (documentId: string, reason: string) => void | Promise<void>,
	) {}

	async processDocument(
		documentId: string,
		userId: string,
		userHint?: string | undefined,
	): Promise<ProcessDocumentResult> {
		const doc = await this.docRepo.findById(documentId)
		if (!doc) {
			return { status: 'backlog', reason: 'document not found' }
		}

		const text = await this.extractText(doc.blobUrl)

		const excerpt = text.slice(0, 3000)

		const classification = await this.classifier.classify({
			documentId,
			excerpt,
			filename: doc.originalFilename,
			userId,
			userHint,
		})

		if (classification.confidence < 0.7 || classification.extractorKey === 'unknown') {
			const reason = `low confidence (${classification.confidence}): ${classification.reason}`
			await this.onBacklogCreated(documentId, reason)
			return { status: 'backlog', reason }
		}

		const extractor = this.getExtractor(classification.extractorKey)
		if (!extractor) {
			const reason = `no extractor found for key: ${classification.extractorKey}`
			await this.onBacklogCreated(documentId, reason)
			return { status: 'backlog', reason }
		}

		await this.docRepo.updateClassification(documentId, classification.extractorKey, null)

		const result = await extractor.extract({
			documentId,
			userId,
			text,
			blobUrl: doc.blobUrl,
			filename: doc.originalFilename,
			mime: doc.mime,
		})

		if (result.status === 'ok' || result.status === 'partial') {
			await this.onExtractionCompleted(documentId, classification.extractorKey, result)
		}

		if (result.status === 'ok' || result.status === 'partial') {
			return {
				status: result.status,
				extractorKey: classification.extractorKey,
				data: result.data,
				confidence: result.confidence,
			}
		}

		if (result.status === 'needs_review') {
			return {
				status: 'needs_review',
				extractorKey: classification.extractorKey,
				data: result.data,
				reason: result.reason,
			}
		}

		return {
			status: 'failed',
			extractorKey: classification.extractorKey,
			reason: result.reason,
		}
	}
}

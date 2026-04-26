import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import type { Document } from '@/lib/contexts/ingestion/domain/types'
import type { ExtractorResult, IExtractor } from '@/lib/contexts/ingestion/extractors/types'
import type { IDocumentRepository } from '@/lib/contexts/ingestion/repositories/document.repository'
import { ExtractionService } from '@/lib/contexts/ingestion/services/extraction.service'

const fakeDoc: Document = {
	id: 'doc-1',
	userId: 'user-1',
	sha256: 'abc123',
	blobUrl: 'https://blob.example.com/doc-1.pdf',
	thumbnailBlobUrl: null,
	mime: 'application/pdf',
	originalFilename: 'form106_2025.pdf',
	userFilename: null,
	uploadedAt: new Date('2025-01-01'),
	ingestedVia: 'web',
	detectedDocType: null,
	detectedYear: null,
	deletedAt: null,
}

function makeMockDocRepo(doc: Document | null): IDocumentRepository {
	return {
		findById: vi.fn().mockResolvedValue(doc),
		findBySha256: vi.fn().mockResolvedValue(null),
		create: vi.fn(),
		findByUserId: vi.fn().mockResolvedValue([]),
		updateClassification: vi.fn().mockResolvedValue(undefined),
	}
}

function makeMockExtractor(result: ExtractorResult<unknown>): IExtractor {
	return {
		key: 'form_106',
		displayName: { he: 'טופס 106', en: 'Form 106' },
		jurisdiction: 'IL',
		classifierHints: [],
		outputSchema: z.object({}),
		extract: vi.fn().mockResolvedValue(result),
	}
}

describe('ExtractionService', () => {
	it('classifies and extracts a document', async () => {
		const docRepo = makeMockDocRepo(fakeDoc)
		const extractorResult: ExtractorResult<unknown> = {
			status: 'ok',
			data: { income: 120000 },
			confidence: 0.92,
		}
		const extractor = makeMockExtractor(extractorResult)

		const classifier = {
			classify: vi.fn().mockResolvedValue({
				extractorKey: 'form_106',
				confidence: 0.95,
				reason: 'Contains 106 header',
			}),
		}

		const getExtractor = vi.fn().mockReturnValue(extractor)
		const extractText = vi.fn().mockResolvedValue('Annual income report — Form 106')
		const onExtractionCompleted = vi.fn()
		const onBacklogCreated = vi.fn()

		const service = new ExtractionService(
			classifier,
			docRepo,
			getExtractor,
			extractText,
			onExtractionCompleted,
			onBacklogCreated,
		)

		const result = await service.processDocument('doc-1', 'user-1')

		expect(classifier.classify).toHaveBeenCalledOnce()
		expect(extractor.extract).toHaveBeenCalledOnce()
		expect(result.status).toBe('ok')
		expect(onExtractionCompleted).toHaveBeenCalledOnce()
		expect(onBacklogCreated).not.toHaveBeenCalled()
	})

	it('creates backlog item when classifier confidence is low', async () => {
		const docRepo = makeMockDocRepo(fakeDoc)

		const classifier = {
			classify: vi.fn().mockResolvedValue({
				extractorKey: 'unknown',
				confidence: 0.3,
				reason: 'No match',
			}),
		}

		const getExtractor = vi.fn()
		const extractText = vi.fn().mockResolvedValue('Some random text')
		const onExtractionCompleted = vi.fn()
		const onBacklogCreated = vi.fn()

		const service = new ExtractionService(
			classifier,
			docRepo,
			getExtractor,
			extractText,
			onExtractionCompleted,
			onBacklogCreated,
		)

		const result = await service.processDocument('doc-1', 'user-1')

		expect(result.status).toBe('backlog')
		expect(onBacklogCreated).toHaveBeenCalledOnce()
		expect(onExtractionCompleted).not.toHaveBeenCalled()
	})
})

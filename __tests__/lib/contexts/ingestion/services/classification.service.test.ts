import { describe, expect, it } from 'vitest'
import { ClassificationService } from '@/lib/contexts/ingestion/services/classification.service'
import type { ILLMClient } from '@/lib/shared/clients/interfaces'

function makeMockLLM(responseJson: Record<string, unknown>): ILLMClient {
	return {
		async chat() {
			return {
				content: JSON.stringify(responseJson),
				model: 'gpt-4o-mini',
				tokensIn: 100,
				tokensOut: 50,
				costUsdMilli: 0.01,
			}
		},
	}
}

const sampleHints = [
	{
		key: 'form_106',
		displayName: { he: 'טופס 106', en: 'Form 106' },
		hints: [
			{
				textKeywords: ['106', 'annual income'],
				issuerSignatures: ['Israel Tax Authority'],
			},
		],
	},
	{
		key: 'form_867',
		displayName: { he: 'טופס 867', en: 'Form 867' },
		hints: [
			{
				textKeywords: ['867', 'capital gains'],
				issuerSignatures: ['Bank Leumi'],
			},
		],
	},
]

describe('ClassificationService', () => {
	it('classifies a document using extractor hints + LLM', async () => {
		const llm = makeMockLLM({
			extractor_key: 'form_106',
			confidence: 0.95,
			reason: 'Contains 106 header',
		})

		const service = new ClassificationService(llm, sampleHints)

		const result = await service.classify({
			documentId: 'doc-1',
			excerpt: 'Annual income report — Form 106 — Israel Tax Authority',
			filename: 'form106_2025.pdf',
			userId: 'user-1',
		})

		expect(result.extractorKey).toBe('form_106')
		expect(result.confidence).toBeGreaterThan(0.7)
		expect(result.reason).toBe('Contains 106 header')
	})

	it('returns unknown for unrecognized documents', async () => {
		const llm = makeMockLLM({
			extractor_key: 'unknown',
			confidence: 0.3,
			reason: 'No match',
		})

		const service = new ClassificationService(llm, sampleHints)

		const result = await service.classify({
			documentId: 'doc-2',
			excerpt: 'Some random text that does not match any extractor',
			filename: 'random.pdf',
			userId: 'user-2',
		})

		expect(result.extractorKey).toBe('unknown')
		expect(result.confidence).toBeLessThan(0.7)
		expect(result.reason).toBe('No match')
	})
})

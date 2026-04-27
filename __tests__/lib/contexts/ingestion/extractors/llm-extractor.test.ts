import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { LLMExtractor } from '@/lib/contexts/ingestion/extractors/llm-extractor'
import type { FormTypeDefinition } from '@/lib/contexts/ingestion/form-types/types'

const TestSchema = z.object({ value: z.number() })

const testDef: FormTypeDefinition = {
	key: 'test_form',
	jurisdiction: 'IL',
	displayName: { he: 'בדיקה', en: 'Test' },
	classifierHints: [],
	outputSchema: TestSchema,
	instructions: 'Extract the value field.',
	toEvents: () => [],
}

function mockLlm(content: string) {
	return {
		chat: vi.fn().mockResolvedValue({
			content,
			model: 'test',
			tokensIn: 0,
			tokensOut: 0,
			costUsdMilli: 0,
		}),
	}
}

const input = {
	documentId: 'd',
	userId: 'u',
	text: 'doc text',
	blobUrl: 'b',
	filename: 'f.pdf',
	mime: 'application/pdf',
}

describe('LLMExtractor', () => {
	it('extracts and validates against outputSchema', async () => {
		const llm = mockLlm('{"value": 42}')
		const extractor = new LLMExtractor(testDef, llm as any)
		const result = await extractor.extract(input)

		expect(result.status).toBe('ok')
		if (result.status === 'ok') {
			expect(result.data).toEqual({ value: 42 })
			expect(result.confidence).toBe(0.85)
		}
	})

	it('strips json fences from LLM output', async () => {
		const llm = mockLlm('```json\n{"value": 99}\n```')
		const extractor = new LLMExtractor(testDef, llm as any)
		const result = await extractor.extract(input)
		expect(result.status).toBe('ok')
	})

	it('returns failed on non-JSON LLM output', async () => {
		const llm = mockLlm('sorry I cannot help')
		const extractor = new LLMExtractor(testDef, llm as any)
		const result = await extractor.extract(input)
		expect(result.status).toBe('failed')
	})

	it('returns needs_review on schema validation failure', async () => {
		const llm = mockLlm('{"wrong_field": "x"}')
		const extractor = new LLMExtractor(testDef, llm as any)
		const result = await extractor.extract(input)
		expect(result.status).toBe('needs_review')
	})

	it('inherits metadata from the form type definition', () => {
		const llm = mockLlm('')
		const extractor = new LLMExtractor(testDef, llm as any)
		expect(extractor.key).toBe('test_form')
		expect(extractor.jurisdiction).toBe('IL')
		expect(extractor.displayName.en).toBe('Test')
	})
})

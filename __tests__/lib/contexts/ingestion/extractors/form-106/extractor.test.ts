import { describe, expect, it, vi } from 'vitest'
import { Form106Extractor } from '@/lib/contexts/ingestion/extractors/form-106/extractor'
import type { ExtractorInput } from '@/lib/contexts/ingestion/extractors/types'
import type { ILLMClient } from '@/lib/shared/clients/interfaces'

const VALID_LLM_RESPONSE = JSON.stringify({
	taxYear: 2025,
	employer: {
		name: 'NVIDIA Israel',
		taxId: '513456789',
		employeeId: 'E12345',
	},
	personal: { idNumber: '123456789', fullName: 'ישראל ישראלי' },
	income: {
		grossSalary: '42130000',
		bonuses: '5000000',
		equityComp102Ordinary: '0',
		equityComp102Cg: '15000000',
		equityComp3i: '0',
		otherTaxable: '0',
	},
	withholdings: {
		incomeTax: '8942000',
		bituachLeumiEmployee: '1200000',
		masBriut: '500000',
	},
	pensionContributions: {
		employee: '2848000',
		employer: '3200000',
		pitzuimEmployer: '3500000',
	},
	kerenHishtalmut: { employee: '1050000', employer: '1575000' },
	creditPoints: 2.25,
})

function makeMockLLM(content: string): ILLMClient {
	return {
		chat: vi.fn().mockResolvedValue({
			content,
			model: 'claude-sonnet-4-20250514',
			tokensIn: 1000,
			tokensOut: 500,
			costUsdMilli: 10,
		}),
	}
}

const sampleInput: ExtractorInput = {
	documentId: 'doc-001',
	userId: 'user-001',
	text: 'טופס 106 — סיכום שנתי לשנת 2025\nשם מעביד: NVIDIA Israel\n...',
	blobUrl: 'https://example.com/blob/doc-001',
	filename: 'form_106_2025.pdf',
	mime: 'application/pdf',
}

describe('Form106Extractor', () => {
	it('extracts structured data from form text', async () => {
		const llm = makeMockLLM(VALID_LLM_RESPONSE)
		const extractor = new Form106Extractor(llm)

		const result = await extractor.extract(sampleInput)

		expect(result.status).toBe('ok')
		if (result.status !== 'ok') throw new Error('Expected ok')

		expect(result.confidence).toBeGreaterThan(0.5)
		expect(result.data.taxYear).toBe(2025)
		expect(result.data.employer.name).toBe('NVIDIA Israel')
		expect(result.data.personal.fullName).toBe('ישראל ישראלי')
		expect(result.data.income.grossSalary).toBe(42130000n)
		expect(result.data.income.bonuses).toBe(5000000n)
		expect(result.data.income.equityComp102Cg).toBe(15000000n)
		expect(result.data.withholdings.incomeTax).toBe(8942000n)
		expect(result.data.pensionContributions.pitzuimEmployer).toBe(3500000n)
		expect(result.data.kerenHishtalmut?.employee).toBe(1050000n)
		expect(result.data.creditPoints).toBe(2.25)
	})

	it('returns failed on invalid LLM output', async () => {
		const llm = makeMockLLM('not json')
		const extractor = new Form106Extractor(llm)

		const result = await extractor.extract(sampleInput)

		expect(result.status).toBe('failed')
		if (result.status !== 'failed') throw new Error('Expected failed')
		expect(result.reason).toContain('not valid JSON')
	})

	it('has correct classifier hints', () => {
		const llm = makeMockLLM('')
		const extractor = new Form106Extractor(llm)

		expect(extractor.key).toBe('form_106')
		expect(extractor.classifierHints).toHaveLength(1)
		expect(extractor.classifierHints[0]?.textKeywords).toContain('טופס 106')
		expect(extractor.jurisdiction).toBe('IL')
	})

	it('passes process.env.LLM_MODEL_EXTRACTOR as the model name', async () => {
		process.env.LLM_MODEL_EXTRACTOR = 'nvcf/test/extractor-model'
		const llm = { chat: vi.fn().mockResolvedValue({
			content: '{}', model: 'x', tokensIn: 0, tokensOut: 0, costUsdMilli: 0,
		})}
		const e = new Form106Extractor(llm as any)
		await e.extract({ documentId:'d', userId:'u', text:'t', blobUrl:'b', filename:'f', mime:'application/pdf' })
		expect(llm.chat).toHaveBeenCalledWith(expect.objectContaining({
			model: 'nvcf/test/extractor-model',
		}))
	})
})

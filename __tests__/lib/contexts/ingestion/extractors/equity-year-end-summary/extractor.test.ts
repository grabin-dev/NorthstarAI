import { describe, expect, it, vi } from 'vitest'
import { EquityYearEndSummaryExtractor } from '@/lib/contexts/ingestion/extractors/equity-year-end-summary/extractor'
import type { ExtractorInput } from '@/lib/contexts/ingestion/extractors/types'
import type { ILLMClient } from '@/lib/shared/clients/interfaces'

const VALID_LLM_RESPONSE = JSON.stringify({
	asOfDate: '2024-12-31',
	taxYear: 2024,
	broker: 'Schwab',
	currency: 'USD',
	holderName: 'Rabin, Gal',
	grants: [
		{
			grantIdExternal: 'G-100001',
			grantDate: '2022-03-15',
			instrument: 'NVDA',
			totalShares: '100.0000',
			taxTrack: '102_cg',
			vestEvents: [
				{ vestDate: '2023-03-15', sharesVested: '25.0000', fmvAtVestMinor: 25000 },
				{ vestDate: '2024-03-15', sharesVested: '25.0000', fmvAtVestMinor: 78000 },
			],
		},
		{
			grantIdExternal: 'G-100002',
			grantDate: '2023-06-01',
			instrument: 'NVDA',
			totalShares: '40.0000',
			taxTrack: '102_cg',
			vestEvents: [{ vestDate: '2024-06-01', sharesVested: '10.0000', fmvAtVestMinor: 120000 }],
		},
	],
	totals: {
		vestedUnsoldShares: '60.0000',
		unvestedShares: '80.0000',
		soldShares: '0.0000',
	},
})

function makeMockLLM(content: string): ILLMClient {
	return {
		chat: vi.fn().mockResolvedValue({
			content,
			model: 'test',
			tokensIn: 100,
			tokensOut: 50,
			costUsdMilli: 1,
		}),
	}
}

const sampleInput: ExtractorInput = {
	documentId: 'doc-001',
	userId: 'user-001',
	text: 'Charles Schwab — Stock Plan Year-End Statement 2024\nGrant G-100001 ...',
	blobUrl: 'minio://x',
	filename: 'schwab_year_end_2024.pdf',
	mime: 'application/pdf',
}

describe('EquityYearEndSummaryExtractor', () => {
	it('extracts grants with per-vest events from valid LLM output', async () => {
		const llm = makeMockLLM(VALID_LLM_RESPONSE)
		const e = new EquityYearEndSummaryExtractor(llm)
		const result = await e.extract(sampleInput)

		expect(result.status).toBe('ok')
		if (result.status !== 'ok') throw new Error('expected ok')

		expect(result.data.taxYear).toBe(2024)
		expect(result.data.broker).toBe('Schwab')
		expect(result.data.grants).toHaveLength(2)

		const g1 = result.data.grants[0]
		expect(g1?.grantIdExternal).toBe('G-100001')
		expect(g1?.grantDate).toBe('2022-03-15')
		expect(g1?.totalShares).toBe(1000000n) // 100.0000 → 100*10000 (z.coerce on bigint of "100.0000" loses fraction)
		expect(g1?.vestEvents).toHaveLength(2)
		expect(g1?.vestEvents[0]?.vestDate).toBe('2023-03-15')
		expect(g1?.vestEvents[0]?.sharesVested).toBe(250000n) // 25.0000

		expect(result.data.totals.vestedUnsoldShares).toBe(600000n) // 60.0000
	})

	it('strips ```json fences if the model wraps output', async () => {
		const llm = makeMockLLM(`\`\`\`json\n${VALID_LLM_RESPONSE}\n\`\`\``)
		const e = new EquityYearEndSummaryExtractor(llm)
		const result = await e.extract(sampleInput)
		expect(result.status).toBe('ok')
	})

	it('returns failed on non-JSON', async () => {
		const llm = makeMockLLM('Sorry, I cannot help with that')
		const e = new EquityYearEndSummaryExtractor(llm)
		const result = await e.extract(sampleInput)
		expect(result.status).toBe('failed')
	})

	it('reads LLM_MODEL_EXTRACTOR from env', async () => {
		const original = process.env.LLM_MODEL_EXTRACTOR
		process.env.LLM_MODEL_EXTRACTOR = 'nvidia/test/foo'
		const chat = vi.fn().mockResolvedValue({
			content: '{}',
			model: 'x',
			tokensIn: 0,
			tokensOut: 0,
			costUsdMilli: 0,
		})
		const llm: ILLMClient = { chat }
		const e = new EquityYearEndSummaryExtractor(llm)
		await e.extract(sampleInput)
		expect(chat).toHaveBeenCalledWith(expect.objectContaining({ model: 'nvidia/test/foo' }))
		process.env.LLM_MODEL_EXTRACTOR = original
	})

	it('uses generic classifier hints (multi-broker) and global jurisdiction', () => {
		const e = new EquityYearEndSummaryExtractor(makeMockLLM(''))
		expect(e.key).toBe('equity_year_end_summary')
		expect(e.jurisdiction).toBe('global')
		const sigs = e.classifierHints[0]?.issuerSignatures ?? []
		expect(sigs).toContain('Charles Schwab')
		expect(sigs).toContain('Morgan Stanley')
		expect(sigs).toContain('Fidelity')
	})
})

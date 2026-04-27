import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ILLMClient } from '@/lib/shared/clients/interfaces'
import { registerExtractor } from '../registry'
import type { ClassifierHint, ExtractorInput, ExtractorResult, IExtractor } from '../types'
import type { EquityYearEndSummary } from './schema'
import { EquityYearEndSummarySchema } from './schema'

const instructions = readFileSync(
	join(process.cwd(), 'lib/contexts/ingestion/extractors/equity-year-end-summary/instructions.md'),
	'utf-8',
)

/** Strip ```json…``` fences that some models emit despite being told not to. */
function stripJsonFences(s: string): string {
	const trimmed = s.trim()
	const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
	return fenced ? (fenced[1] ?? trimmed) : trimmed
}

/**
 * Generic equity year-end summary extractor — works for any broker that emits
 * a stock-plan year-end statement (Schwab Stock Plan, Morgan Stanley Shareworks,
 * E*Trade Corporate Services, Fidelity NetBenefits, Computershare, UBS One
 * Source). Broker name is captured as a field, not hard-coded.
 */
export class EquityYearEndSummaryExtractor implements IExtractor<EquityYearEndSummary> {
	readonly key = 'equity_year_end_summary'
	readonly displayName = {
		he: 'סיכום שנתי — תוכנית מניות (broker אגנוסטי)',
		en: 'Equity year-end statement (broker-agnostic)',
	}
	// Tagged "global": the document format is similar across brokers regardless
	// of the user's tax residence. Section 102 / capital-gains rules are applied
	// downstream by jurisdiction packs.
	readonly jurisdiction = 'global'
	readonly classifierHints: ClassifierHint[] = [
		{
			textKeywords: [
				'Year-End Statement',
				'Equity Awards',
				'Stock Plan',
				'RSU Summary',
				'Vesting',
				'Restricted Stock',
				'Equity Award Center',
				'Award Summary',
			],
			issuerSignatures: [
				'Charles Schwab',
				'Schwab Stock Plan',
				'Morgan Stanley',
				'Shareworks',
				'E*Trade',
				'ETRADE',
				'Fidelity',
				'NetBenefits',
				'Computershare',
				'UBS',
			],
			filenamePattern:
				/(stock[-_ ]plan|equity|year[-_ ]end|rsu|schwab|shareworks|etrade|fidelity|computershare|ubs)/i,
		},
	]
	readonly outputSchema = EquityYearEndSummarySchema

	private llm: ILLMClient

	constructor(llm: ILLMClient) {
		this.llm = llm
	}

	async extract(input: ExtractorInput): Promise<ExtractorResult<EquityYearEndSummary>> {
		const response = await this.llm.chat({
			model: process.env.LLM_MODEL_EXTRACTOR ?? 'gpt-4o',
			messages: [
				{
					role: 'system',
					content: `You are a document data extractor. Follow these instructions precisely:\n\n${instructions}`,
				},
				{
					role: 'user',
					content: `Extract equity year-end statement data from the following document text. Return ONLY valid JSON, no markdown fences or extra text.\n\nDocument (filename: ${input.filename}):\n\n${input.text}`,
				},
			],
			temperature: 0,
		})

		let parsed: unknown
		try {
			parsed = JSON.parse(stripJsonFences(response.content))
		} catch {
			return {
				status: 'failed',
				reason: `LLM response is not valid JSON: ${response.content.slice(0, 200)}`,
			}
		}

		const result = EquityYearEndSummarySchema.safeParse(parsed)

		if (result.success) {
			return {
				status: 'ok',
				data: result.data,
				confidence: 0.85,
			}
		}

		return {
			status: 'needs_review',
			data: parsed as Partial<EquityYearEndSummary>,
			reason: `Schema validation failed: ${result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`,
		}
	}
}

export function registerEquityYearEndSummary(llm: ILLMClient) {
	registerExtractor(new EquityYearEndSummaryExtractor(llm))
}

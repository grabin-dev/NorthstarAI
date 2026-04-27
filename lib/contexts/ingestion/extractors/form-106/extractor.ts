import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ILLMClient } from '@/lib/shared/clients/interfaces'
import { registerExtractor } from '../registry'
import type { ClassifierHint, ExtractorInput, ExtractorResult, IExtractor } from '../types'
import type { Form106 } from './schema'
import { Form106Schema } from './schema'

const instructions = readFileSync(
	join(process.cwd(), 'lib/contexts/ingestion/extractors/form-106/instructions.md'),
	'utf-8',
)

/**
 * Strip ```json … ``` (or plain ```…```) fences that some models prepend
 * despite being told not to. Only strips outermost fences; inner content is
 * untouched.
 */
function stripJsonFences(s: string): string {
	const trimmed = s.trim()
	const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
	return fenced ? (fenced[1] ?? trimmed) : trimmed
}

export class Form106Extractor implements IExtractor<Form106> {
	readonly key = 'form_106'
	readonly displayName = {
		he: 'טופס 106 — סיכום שנתי',
		en: 'Form 106 — Annual Income Summary',
	}
	readonly jurisdiction = 'IL'
	readonly classifierHints: ClassifierHint[] = [
		{
			textKeywords: ['טופס 106', '106 טופס'],
			filenamePattern: /106/i,
		},
	]
	readonly outputSchema = Form106Schema

	private llm: ILLMClient

	constructor(llm: ILLMClient) {
		this.llm = llm
	}

	async extract(input: ExtractorInput): Promise<ExtractorResult<Form106>> {
		const response = await this.llm.chat({
			model: process.env.LLM_MODEL_EXTRACTOR ?? 'gpt-4o',
			messages: [
				{
					role: 'system',
					content: `You are a document data extractor. Follow these instructions precisely:\n\n${instructions}`,
				},
				{
					role: 'user',
					content: `Extract Form 106 data from the following document text. Return ONLY valid JSON, no markdown fences or extra text.\n\nDocument (filename: ${input.filename}):\n\n${input.text}`,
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

		const result = Form106Schema.safeParse(parsed)

		if (result.success) {
			return {
				status: 'ok',
				data: result.data,
				confidence: 0.85,
			}
		}

		return {
			status: 'needs_review',
			data: parsed as Partial<Form106>,
			reason: `Schema validation failed: ${result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`,
		}
	}
}

export function registerForm106(llm: ILLMClient) {
	registerExtractor(new Form106Extractor(llm))
}

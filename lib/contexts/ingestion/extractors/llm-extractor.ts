import type { ILLMClient } from '@/lib/shared/clients/interfaces'
import type { FormTypeDefinition } from '../form-types/types'
import type { ClassifierHint, DisplayName, ExtractorInput, ExtractorResult, IExtractor } from './types'

function stripJsonFences(s: string): string {
	const trimmed = s.trim()
	const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
	return fenced ? (fenced[1] ?? trimmed) : trimmed
}

export class LLMExtractor implements IExtractor {
	readonly key: string
	readonly displayName: DisplayName
	readonly jurisdiction: string
	readonly classifierHints: ClassifierHint[]
	readonly outputSchema: FormTypeDefinition['outputSchema']

	constructor(
		private formType: FormTypeDefinition,
		private llm: ILLMClient,
	) {
		this.key = formType.key
		this.displayName = formType.displayName
		this.jurisdiction = formType.jurisdiction
		this.classifierHints = formType.classifierHints
		this.outputSchema = formType.outputSchema
	}

	async extract(input: ExtractorInput): Promise<ExtractorResult<unknown>> {
		const response = await this.llm.chat({
			model: process.env.LLM_MODEL_EXTRACTOR ?? 'gpt-4o',
			messages: [
				{
					role: 'system',
					content: `You are a document data extractor. Follow these instructions precisely:\n\n${this.formType.instructions}`,
				},
				{
					role: 'user',
					content: `Extract data from this document. Return ONLY valid JSON, no markdown fences or extra text.\n\nDocument (filename: ${input.filename}):\n\n${input.text}`,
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

		const result = this.formType.outputSchema.safeParse(parsed)
		if (result.success) {
			return { status: 'ok', data: result.data, confidence: 0.85 }
		}

		return {
			status: 'needs_review',
			data: parsed as Partial<unknown>,
			reason: `Schema validation failed: ${result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`,
		}
	}
}

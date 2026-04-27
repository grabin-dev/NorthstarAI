import type { ILLMClient } from '@/lib/shared/clients/interfaces'
import type { ClassificationResult } from '../domain/types'
import type { ClassifierHint } from '../extractors/types'

type ExtractorHintEntry = {
	key: string
	displayName: { he: string; en: string }
	hints: ClassifierHint[]
}

type ClassifyInput = {
	documentId: string
	excerpt: string
	filename: string
	userId: string
	userHint?: string | undefined
}

const SYSTEM_PROMPT = `You are a document classifier for Israeli financial documents.
Your job is to determine which extractor should handle a given document.

Available extractors:
{{EXTRACTORS}}

Respond with JSON only — no markdown, no explanation.
Schema: { "extractor_key": string, "confidence": number (0-1), "reason": string }

If no extractor matches, use extractor_key "unknown".`

function buildExtractorList(entries: ExtractorHintEntry[]): string {
	return entries
		.map((e) => {
			const keywords = e.hints
				.flatMap((h) => [...(h.textKeywords ?? []), ...(h.issuerSignatures ?? [])])
				.join(', ')
			return `- ${e.key} (${e.displayName.en}): keywords=[${keywords}]`
		})
		.join('\n')
}

export class ClassificationService {
	constructor(
		private llm: ILLMClient,
		private extractorHints: ExtractorHintEntry[],
	) {}

	async classify(input: ClassifyInput): Promise<ClassificationResult> {
		const systemPrompt = SYSTEM_PROMPT.replace(
			'{{EXTRACTORS}}',
			buildExtractorList(this.extractorHints),
		)

		const userMessage = [
			`Document ID: ${input.documentId}`,
			`Filename: ${input.filename}`,
			input.userHint ? `User hint: ${input.userHint}` : '',
			'',
			'Excerpt:',
			input.excerpt,
		]
			.filter(Boolean)
			.join('\n')

		const response = await this.llm.chat({
			model: process.env.LLM_MODEL_FAST ?? 'gpt-4o-mini',
			messages: [
				{ role: 'system', content: systemPrompt },
				{ role: 'user', content: userMessage },
			],
			temperature: 0,
		})

		try {
			const parsed = JSON.parse(response.content) as {
				extractor_key: string
				confidence: number
				reason: string
			}
			return {
				extractorKey: parsed.extractor_key,
				confidence: parsed.confidence,
				reason: parsed.reason,
			}
		} catch {
			return {
				extractorKey: 'unknown',
				confidence: 0,
				reason: 'parse failed',
			}
		}
	}
}

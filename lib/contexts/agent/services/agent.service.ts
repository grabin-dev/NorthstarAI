import type { LanguageModel } from 'ai'
import type { IDocumentRepository } from '@/lib/contexts/ingestion/repositories/document.repository'
import type { IIncomeRepository } from '@/lib/contexts/finance/repositories/income.repository'
import { createCiteDocumentTool } from '@/lib/contexts/agent/tools/cite-document'
import { createGetDocumentExcerptTool } from '@/lib/contexts/agent/tools/get-document-excerpt'
import { createQueryEventsTool } from '@/lib/contexts/agent/tools/query-events'
import { runAgentTurn } from '@/lib/contexts/agent/runtime/agent'

const SYSTEM_PROMPT = `אתה יועץ פיננסי מקצועי. ענה בעברית.
- ציין מקור (cite_document) בכל פעם שאתה משתמש במספר ממסמך.
- אל תמציא נתונים — אם אין לך אותם, השתמש ב-query_events לשליפת אירועי הכנסה.
- הצע לראות את המסמך המקורי כשרלוונטי.`

export class AgentService {
	constructor(
		private deps: {
			docRepo: IDocumentRepository
			incomeRepo: IIncomeRepository
			model: LanguageModel
		},
	) {}

	async chat(input: {
		userId: string
		conversationId: string
		channel: 'web' | 'tg'
		message: string
	}) {
		const tools = [
			createCiteDocumentTool(),
			createGetDocumentExcerptTool({
				getDocument: async (id, userId) => {
					const d = await this.deps.docRepo.findById(id)
					if (!d || d.userId !== userId) throw new Error('not found')
					return {
						id: d.id,
						title: d.originalFilename,
						docType: d.detectedDocType ?? null,
						uploadedAt: d.uploadedAt.toISOString(),
					}
				},
			}),
			createQueryEventsTool({
				queryIncomeEvents: async (userId, filter) => {
					const events = await this.deps.incomeRepo.findByUser(userId, filter)
					return events.map((e) => ({
						id: e.id,
						kind: e.kind,
						amountMinor: e.amountMinor,
						currency: e.currency,
						eventDate: e.eventDate,
					}))
				},
			}),
		]

		return runAgentTurn({
			...input,
			tools,
			model: this.deps.model,
			systemPrompt: SYSTEM_PROMPT,
		})
	}
}

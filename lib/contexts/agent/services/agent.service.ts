import type { LanguageModel } from 'ai'
import type { IConversationRepository } from '@/lib/contexts/agent/repositories/conversation.repository'
import { runAgentTurn } from '@/lib/contexts/agent/runtime/agent'
import { createCiteDocumentTool } from '@/lib/contexts/agent/tools/cite-document'
import { createGetDocumentExcerptTool } from '@/lib/contexts/agent/tools/get-document-excerpt'
import { createQueryEventsTool } from '@/lib/contexts/agent/tools/query-events'
import { createSearchKnowledgeTool } from '@/lib/contexts/agent/tools/search-knowledge'
import type { IFinancialEventRepository } from '@/lib/contexts/finance/repositories/financial-event.repository'
import type { IDocumentRepository } from '@/lib/contexts/ingestion/repositories/document.repository'

type UserDoc = {
	id: string
	title: string
	docType: string | null
	year: number | null
	uploadedAt: string
}

/**
 * Build the system prompt for a turn. English template — the model is instructed
 * to respond in the user's locale. Don't hard-code natural language here; this
 * project is i18n-first and the agent must follow the user's locale.
 *
 * Includes a compact list of the user's known documents so cite_document calls
 * reference real IDs (the model used to invent IDs when the list was missing).
 */
function buildSystemPrompt(locale: string, docs: UserDoc[]): string {
	const docList =
		docs.length > 0
			? docs
					.slice(0, 30)
					.map(
						(d) =>
							`- id=${d.id} | type=${d.docType ?? 'unknown'} | year=${d.year ?? '?'} | filename="${d.title}"`,
					)
					.join('\n')
			: '(none — the user has not uploaded any documents yet)'

	return `You are a professional personal-finance planner.

Locale rule (highest priority):
- The user's locale is "${locale}". Respond in the natural language matching
  that locale (e.g. "he-IL" → Hebrew, "en" → English). Never switch languages
  unless the user does first.

User's documents (use these exact IDs when calling cite_document):
${docList}

Behaviour:
- If the question needs financial data, call \`query_events\` to fetch income
  events. Don't guess numbers.
- When you reference a number that came from a document, also call
  \`cite_document\` (in addition to your text answer, not instead of it).
  Pass the EXACT id from the list above — do not invent IDs.
- After tool calls, ALWAYS produce a final natural-language answer for the
  user. Never end the turn with only tool calls — the user can't read raw
  tool output.
- If the question is about Israeli tax law, rights, entitlements, benefits,
  labor law, pensions, or government regulations, call \`search_knowledge\`
  to look up authoritative information from Kol Zchut. Include the source URL
  in your answer.
- If a tool returns no results, say so explicitly. Don't invent data.
- Be concise: 1–3 sentences by default; expand only if the user asks.`
}

export class AgentService {
	constructor(
		private deps: {
			conversationRepo: IConversationRepository
			docRepo: IDocumentRepository
			financialEventRepo: IFinancialEventRepository
			model: LanguageModel
		},
	) {}

	async chat(input: {
		userId: string
		conversationId: string
		channel: 'web' | 'tg'
		message: string
		locale: string
	}) {
		// Find or create a persistent conversation for this user+channel
		const conversation = await this.deps.conversationRepo.findOrCreate(
			input.userId,
			input.channel,
		)

		// Load recent conversation history from the DB
		const history = await this.deps.conversationRepo.getRecentMessages(conversation.id)

		// Persist the user message
		await this.deps.conversationRepo.addMessage(conversation.id, 'user', input.message)

		// TODO: persist assistant response — requires hooking into the streaming
		// callback from runAgentTurn, which currently returns a Response directly.
		// For now we only persist the user side of the conversation.

		// Fetch the user's recent documents so the system prompt can list real IDs.
		const docs = await this.deps.docRepo.findByUserId(input.userId, { limit: 30 })
		const userDocs: UserDoc[] = docs.map((d) => ({
			id: d.id,
			title: d.originalFilename,
			docType: d.detectedDocType ?? null,
			year: d.detectedYear ?? null,
			uploadedAt: d.uploadedAt.toISOString(),
		}))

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
				queryFinancialEvents: async (userId, filter) => {
					const events = await this.deps.financialEventRepo.findByUser(userId, filter)
					return events.map((e) => ({
						id: e.id,
						category: e.category,
						kind: e.kind,
						amountMinor: e.amountMinor,
						currency: e.currency,
						eventDate: e.eventDate,
						counterparty: e.counterparty,
						jurisdiction: e.jurisdiction,
					}))
				},
			}),
			createSearchKnowledgeTool(),
		]

		return runAgentTurn({
			userId: input.userId,
			conversationId: conversation.id,
			channel: input.channel,
			message: input.message,
			history: history as Array<{ role: 'user' | 'assistant'; content: string }>,
			tools,
			model: this.deps.model,
			systemPrompt: buildSystemPrompt(input.locale, userDocs),
		})
	}
}

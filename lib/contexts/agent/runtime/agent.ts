import type { LanguageModel, ToolSet } from 'ai'
import { tool as aiTool, stepCountIs, streamText } from 'ai'
import type { ToolDefinition } from '@/lib/contexts/agent/tools/types'

type RunInput = {
	userId: string
	conversationId: string
	channel: 'web' | 'tg'
	message: string
	history?: Array<{ role: 'user' | 'assistant'; content: string }>
	tools: ToolDefinition[]
	model: LanguageModel
	systemPrompt: string
}

/**
 * Convert internal ToolDefinition[] to AI SDK ToolSet.
 * The AI SDK v5 `tool()` factory has a heavily-generic signature that fights
 * with strict-mode `exactOptionalPropertyTypes` when we hand it Zod schemas
 * via a generic helper, so we cast through `unknown` once at this boundary.
 */
function toAITools(defs: ToolDefinition[], context: { userId: string }): ToolSet {
	const out: Record<string, unknown> = {}
	for (const d of defs) {
		out[d.name] = aiTool({
			description: d.description,
			inputSchema: d.schema as never,
			execute: async (args: unknown) => d.execute(args, context),
		})
	}
	return out as ToolSet
}

export async function runAgentTurn(input: RunInput): Promise<Response> {
	const messages = [...(input.history ?? []), { role: 'user' as const, content: input.message }]
	const result = streamText({
		model: input.model,
		system: input.systemPrompt,
		messages,
		tools: toAITools(input.tools, { userId: input.userId }),
		stopWhen: stepCountIs(5),
	})
	return result.toUIMessageStreamResponse()
}

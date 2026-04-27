import { streamText, tool as aiTool } from 'ai'
import type { LanguageModel } from 'ai'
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

/** Convert internal ToolDefinition[] to AI SDK tool record */
function toAITools(defs: ToolDefinition[], context: { userId: string }) {
	const out: Record<string, any> = {}
	for (const d of defs) {
		out[d.name] = aiTool({
			description: d.description,
			parameters: d.schema as any,
			execute: async (args: unknown) => d.execute(args, context),
		})
	}
	return out
}

export async function runAgentTurn(input: RunInput): Promise<Response> {
	const messages = [
		...(input.history ?? []),
		{ role: 'user' as const, content: input.message },
	]
	const result = streamText({
		// Cast bridges @ai-sdk/openai v3 model → ai v4/v5 streamText; safe after pnpm install with ai@^5
		model: input.model as any,
		system: input.systemPrompt,
		messages,
		tools: toAITools(input.tools, { userId: input.userId }),
		maxSteps: 5,
	})
	return result.toDataStreamResponse()
}

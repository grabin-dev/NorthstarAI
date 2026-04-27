import { z } from 'zod'
import type { IMemoryClient } from '@/lib/shared/clients/interfaces'
import type { ToolDefinition } from './types'

const RememberSchema = z.object({
	content: z.string(),
	metadata: z.record(z.string(), z.unknown()).optional(),
})

const ForgetSchema = z.object({
	memoryId: z.string(),
})

export function createRememberTool(deps: {
	memoryClient: IMemoryClient
}): ToolDefinition {
	return {
		name: 'remember',
		description:
			'Save a fact about the user to long-term memory. Use this when the user shares ' +
			'preferences, financial goals, family details, or other information worth remembering ' +
			'across conversations.',
		schema: RememberSchema,
		async execute(args: unknown, context: { userId: string }) {
			const parsed = RememberSchema.parse(args)
			try {
				const result = await deps.memoryClient.add(
					context.userId,
					parsed.content,
					parsed.metadata,
				)
				return { saved: true, memoryId: result.id }
			} catch {
				return { saved: false, error: 'Failed to save memory. Continuing without persistence.' }
			}
		},
	}
}

export function createForgetTool(deps: {
	memoryClient: IMemoryClient
}): ToolDefinition {
	return {
		name: 'forget',
		description:
			'Remove a specific memory by its ID. Use this when the user asks you to forget ' +
			'something or when a previously stored fact is no longer accurate.',
		schema: ForgetSchema,
		async execute(args: unknown, _context: { userId: string }) {
			const parsed = ForgetSchema.parse(args)
			try {
				await deps.memoryClient.delete(parsed.memoryId)
				return { deleted: true, memoryId: parsed.memoryId }
			} catch {
				return { deleted: false, error: 'Failed to delete memory. It may not exist.' }
			}
		},
	}
}

import type { z } from 'zod'

export type ToolDefinition = {
	name: string
	description: string
	schema: z.ZodType
	execute: (args: unknown, context: { userId: string }) => Promise<unknown>
}

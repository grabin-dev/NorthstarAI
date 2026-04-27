import { z } from 'zod'
import type { ToolDefinition } from './types'

const QueryEventsSchema = z.object({
	category: z.string().optional(),
	kind: z.string().optional(),
	// LLM tool calls sometimes pass numeric args as strings (e.g. {"year":"2024"});
	// coerce keeps the wire format permissive without weakening the runtime type.
	year: z.coerce.number().optional(),
	jurisdiction: z.string().optional(),
})

export type FinancialEventResult = {
	id: string
	category: string
	kind: string
	amountMinor: bigint
	currency: string
	eventDate: string
	counterparty: string | null
	jurisdiction: string
}

export type QueryFinancialEventsDep = (
	userId: string,
	filter: {
		category?: string | undefined
		kind?: string | undefined
		year?: number | undefined
		jurisdiction?: string | undefined
	},
) => Promise<Array<FinancialEventResult>>

function serialiseEvent(event: FinancialEventResult): Record<string, unknown> {
	return {
		id: event.id,
		category: event.category,
		kind: event.kind,
		amountMinor: event.amountMinor.toString(),
		currency: event.currency,
		eventDate: event.eventDate,
		counterparty: event.counterparty,
		jurisdiction: event.jurisdiction,
	}
}

export function createQueryEventsTool(deps: {
	queryFinancialEvents: QueryFinancialEventsDep
}): ToolDefinition {
	return {
		name: 'query_events',
		description:
			'Query financial events (income, tax, pension, fees). Filter by category, kind, year, and/or jurisdiction.',
		schema: QueryEventsSchema,
		async execute(args: unknown, context: { userId: string }) {
			const parsed = QueryEventsSchema.parse(args)
			const events = await deps.queryFinancialEvents(context.userId, {
				category: parsed.category,
				kind: parsed.kind,
				year: parsed.year,
				jurisdiction: parsed.jurisdiction,
			})
			return events.map(serialiseEvent)
		},
	}
}

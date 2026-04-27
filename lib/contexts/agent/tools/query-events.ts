import { z } from 'zod'
import type { ToolDefinition } from './types'

const QueryEventsSchema = z.object({
	kind: z.string().optional(),
	// LLM tool calls sometimes pass numeric args as strings (e.g. {"year":"2024"});
	// coerce keeps the wire format permissive without weakening the runtime type.
	year: z.coerce.number().optional(),
})

export type IncomeEvent = {
	id: string
	kind: string
	amountMinor: bigint
	currency: string
	eventDate: string
}

export type QueryIncomeEventsDep = (
	userId: string,
	filter: { kind?: string | undefined; year?: number | undefined },
) => Promise<Array<IncomeEvent>>

/** Serialise an income event, converting bigint fields to strings. */
function serialiseEvent(event: IncomeEvent): Record<string, unknown> {
	return {
		id: event.id,
		kind: event.kind,
		amountMinor: event.amountMinor.toString(),
		currency: event.currency,
		eventDate: event.eventDate,
	}
}

export function createQueryEventsTool(deps: {
	queryIncomeEvents: QueryIncomeEventsDep
}): ToolDefinition {
	return {
		name: 'query_events',
		description: 'Query income events, optionally filtering by kind and/or year.',
		schema: QueryEventsSchema,
		async execute(args: unknown, context: { userId: string }) {
			const parsed = QueryEventsSchema.parse(args)
			const events = await deps.queryIncomeEvents(context.userId, {
				kind: parsed.kind,
				year: parsed.year,
			})
			return events.map(serialiseEvent)
		},
	}
}

import { z } from 'zod'
import type { ToolDefinition } from './types'

const ListMissingFormsSchema = z.object({
	taxYear: z.coerce.number().optional(),
	jurisdiction: z
		.enum(['IL', 'US'])
		.optional()
		.describe('ISO 3166 country code: "IL" for Israel (default), "US" for United States.'),
})

export type MissingFormsResult = {
	found: string[]
	missing: string[]
	taxYear: number
	jurisdiction: string
}

/**
 * Expected form schemaKeys per jurisdiction. Add entries here when new
 * jurisdictions are supported — no hard-coding inside the tool execute body.
 */
const EXPECTED_FORMS: Record<string, string[]> = {
	IL: ['form_106', 'schwab_holdings', 'trustee_statement'],
}

/** Map common aliases (Hebrew / English / full names) to ISO codes. */
const JURISDICTION_ALIASES: Record<string, string> = {
	il: 'IL',
	israel: 'IL',
	ישראל: 'IL',
	us: 'US',
	usa: 'US',
	'united states': 'US',
}

function normalizeJurisdiction(raw: string | undefined): string {
	if (!raw) return 'IL'
	const key = raw.trim().toLowerCase()
	return JURISDICTION_ALIASES[key] ?? raw.toUpperCase()
}

export type FindByUserDep = (
	userId: string,
	filters?: {
		year?: number | undefined
		jurisdiction?: string | undefined
	},
) => Promise<Array<{ schemaKey: string }>>

export type GetExpectedFormsDep = (jurisdiction: string) => string[]

export function createListMissingFormsTool(deps: {
	findByUser: FindByUserDep
	getExpectedForms?: GetExpectedFormsDep
}): ToolDefinition {
	const getExpected =
		deps.getExpectedForms ?? ((jurisdiction: string) => EXPECTED_FORMS[jurisdiction] ?? [])

	return {
		name: 'list_missing_forms',
		description:
			'Check which expected tax forms are missing for a given jurisdiction and tax year. ' +
			'Returns the list of found and missing form types. ' +
			'jurisdiction must be an ISO country code: "IL" (Israel) or "US"; default is "IL".',
		schema: ListMissingFormsSchema,
		async execute(args: unknown, context: { userId: string }) {
			// Tolerate aliases (e.g. "ישראל", "Israel") even though the schema is strict —
			// some providers loosely follow JSON Schema enums.
			const raw =
				args && typeof args === 'object' && 'jurisdiction' in args
					? (args as { jurisdiction?: unknown }).jurisdiction
					: undefined
			const looseJurisdiction = typeof raw === 'string' ? raw : undefined
			const cleaned: Record<string, unknown> = { ...(args as Record<string, unknown>) }
			delete cleaned.jurisdiction
			const parsed = ListMissingFormsSchema.parse(cleaned)
			const taxYear = parsed.taxYear ?? new Date().getFullYear() - 1
			const jurisdiction = normalizeJurisdiction(looseJurisdiction)

			const events = await deps.findByUser(context.userId, {
				year: taxYear,
				jurisdiction,
			})

			const existingKeys = new Set(events.map((e) => e.schemaKey))
			const expected = getExpected(jurisdiction)

			const found = expected.filter((key) => existingKeys.has(key))
			const missing = expected.filter((key) => !existingKeys.has(key))

			return { found, missing, taxYear, jurisdiction } satisfies MissingFormsResult
		},
	}
}

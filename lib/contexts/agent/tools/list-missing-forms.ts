import { z } from 'zod'
import type { ToolDefinition } from './types'

const ListMissingFormsSchema = z.object({
	taxYear: z.coerce.number().optional(),
	jurisdiction: z.string().optional(),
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
			'Returns the list of found and missing form types.',
		schema: ListMissingFormsSchema,
		async execute(args: unknown, context: { userId: string }) {
			const parsed = ListMissingFormsSchema.parse(args)
			const taxYear = parsed.taxYear ?? new Date().getFullYear() - 1
			const jurisdiction = parsed.jurisdiction ?? 'IL'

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

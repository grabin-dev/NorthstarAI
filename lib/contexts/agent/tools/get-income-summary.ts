import { z } from 'zod'
import type { ToolDefinition } from './types'

const GetIncomeSummarySchema = z.object({
	year: z.coerce.number().optional(),
})

export type BreakdownEntry = {
	category: string
	kind: string
	total: string
	currency: string
}

export type IncomeSummaryResult = {
	year: number
	totalIncome: string
	totalTax: string
	breakdown: BreakdownEntry[]
}

export type FindByUserDep = (
	userId: string,
	filters?: {
		year?: number | undefined
	},
) => Promise<
	Array<{
		category: string
		kind: string
		amountMinor: bigint
		currency: string
	}>
>

export function createGetIncomeSummaryTool(deps: {
	findByUser: FindByUserDep
}): ToolDefinition {
	return {
		name: 'get_income_summary',
		description:
			'Summarise total income and tax by category for a given year. ' +
			'Groups financial events by category and kind, and sums amounts.',
		schema: GetIncomeSummarySchema,
		async execute(args: unknown, context: { userId: string }) {
			const parsed = GetIncomeSummarySchema.parse(args)
			const year = parsed.year ?? new Date().getFullYear()

			const events = await deps.findByUser(context.userId, { year })

			// Group by category+kind+currency
			const groups = new Map<string, { category: string; kind: string; total: bigint; currency: string }>()
			let totalIncome = 0n
			let totalTax = 0n

			for (const e of events) {
				const key = `${e.category}|${e.kind}|${e.currency}`
				const existing = groups.get(key)
				if (existing) {
					existing.total += e.amountMinor
				} else {
					groups.set(key, {
						category: e.category,
						kind: e.kind,
						total: e.amountMinor,
						currency: e.currency,
					})
				}

				if (e.category === 'income') {
					totalIncome += e.amountMinor
				} else if (e.category === 'tax') {
					totalTax += e.amountMinor
				}
			}

			const breakdown: BreakdownEntry[] = [...groups.values()].map((g) => ({
				category: g.category,
				kind: g.kind,
				total: g.total.toString(),
				currency: g.currency,
			}))

			return {
				year,
				totalIncome: totalIncome.toString(),
				totalTax: totalTax.toString(),
				breakdown,
			} satisfies IncomeSummaryResult
		},
	}
}

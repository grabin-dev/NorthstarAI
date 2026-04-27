import { z } from 'zod'

/**
 * Shares stored as bigint × 10000 (4-decimal precision).
 * Accepts decimal strings ("100.5"), integer strings ("100"), or bigints.
 */
const SharesMinor = z
	.union([z.string(), z.number(), z.bigint()])
	.transform((v, ctx) => {
		if (typeof v === 'bigint') return v
		const s = String(v).trim()
		if (!/^-?\d+(\.\d+)?$/.test(s)) {
			ctx.addIssue({ code: 'custom', message: `not a numeric: ${s}` })
			return z.NEVER
		}
		const [whole, frac = ''] = s.split('.')
		const padded = (frac + '0000').slice(0, 4) // exactly 4 decimals
		return BigInt((whole ?? '0') + padded)
	})

/** Money stored as bigint of minor units (cents, agorot, …). */
const MoneyMinor = z.coerce.bigint()

/** A single per-vest record. Critical for Section 102 24-month lockup logic. */
export const VestEventSchema = z.object({
	vestDate: z.string(), // ISO date "YYYY-MM-DD"
	sharesVested: SharesMinor,
	fmvAtVestMinor: MoneyMinor.optional(), // FMV at vest in instrument-currency minor units (e.g. USD cents)
})
export type VestEvent = z.infer<typeof VestEventSchema>

/** A single grant on the year-end statement, with its per-vest schedule. */
export const EquityGrantSchema = z.object({
	grantIdExternal: z.string(),
	grantDate: z.string(), // ISO date — anchors the Section 102 24-mo lockup for IL users
	instrument: z.string(), // ticker as it appears on the statement, e.g. "NVDA", "AAPL"
	totalShares: SharesMinor, // total granted (vested + unvested)
	vestEvents: z.array(VestEventSchema).default([]),
	taxTrack: z.enum(['102_cg', '102_ordinary', '3i', 'unknown']).default('unknown'),
})
export type EquityGrant = z.infer<typeof EquityGrantSchema>

/** Aggregate snapshot from the year-end summary block. */
export const EquityYearEndSummarySchema = z.object({
	asOfDate: z.string(), // ISO date — the statement's "as of"
	taxYear: z.number().int(),
	/** Broker name as printed on the document — Schwab, Morgan Stanley, E*Trade, Fidelity, etc. */
	broker: z.string(),
	accountIdMasked: z.string().optional(),
	/** ISO-4217 currency code of the statement (USD, EUR, GBP, ILS …). */
	currency: z.string().default('USD'),
	holderName: z.string().optional(),

	grants: z.array(EquityGrantSchema).default([]),

	// Aggregates — sources of truth are the per-vest events; these are just summary.
	totals: z.object({
		vestedUnsoldShares: SharesMinor.default(0n),
		unvestedShares: SharesMinor.default(0n),
		soldShares: SharesMinor.default(0n),
	}),
})
export type EquityYearEndSummary = z.infer<typeof EquityYearEndSummarySchema>

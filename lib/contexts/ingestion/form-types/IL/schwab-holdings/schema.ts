import { z } from 'zod'

const MoneyMinor = z.coerce.bigint()
const ShareCount = z.coerce.bigint()

const TaxTrack = z.enum(['102_cg', '102_ordinary', '3i', 'unknown']).optional()

const HoldingSchema = z.object({
	symbol: z.string(),
	shares: ShareCount,
	costBasisUsdMinor: MoneyMinor,
	marketValueUsdMinor: MoneyMinor,
	grantDate: z.string().optional(),
	vestDate: z.string().optional(),
	taxTrack: TaxTrack,
})

export const SchwabHoldingsSchema = z.object({
	asOfDate: z.string(),
	taxYear: z.number().int(),
	accountNumber: z.string(),
	broker: z.string(),
	holdings: z.array(HoldingSchema),
	totalMarketValueUsdMinor: MoneyMinor,
})

export type SchwabHoldings = z.infer<typeof SchwabHoldingsSchema>

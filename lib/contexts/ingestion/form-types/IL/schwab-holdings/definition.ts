import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FormTypeDefinition } from '../../types'
import { SchwabHoldingsSchema } from './schema'

const instructions = readFileSync(
	join(process.cwd(), 'lib/contexts/ingestion/form-types/IL/schwab-holdings/instructions.md'),
	'utf-8',
)

export const schwabHoldingsDefinition: FormTypeDefinition = {
	key: 'schwab_holdings',
	jurisdiction: 'IL',
	displayName: { he: 'דוח אחזקות שוואב — סיכום שנתי', en: 'Schwab Holdings — Year-End Equity Summary' },
	classifierHints: [
		{
			textKeywords: ['schwab', 'charles schwab', 'equity award', 'stock plan'],
			filenamePattern: /schwab/i,
		},
	],
	outputSchema: SchwabHoldingsSchema,
	instructions,
	toEvents(extracted, _meta) {
		const data = SchwabHoldingsSchema.parse(extracted)
		return data.holdings.map((h) => ({
			category: 'equity',
			kind: 'holding_snapshot',
			eventDate: data.asOfDate,
			taxYear: data.taxYear,
			amountMinor: h.marketValueUsdMinor,
			currency: 'USD',
			counterparty: data.broker,
			labelKey: `equity.holding.${h.symbol.toLowerCase()}`,
			data: {
				symbol: h.symbol,
				shares: h.shares.toString(),
				costBasisUsdMinor: h.costBasisUsdMinor.toString(),
				marketValueUsdMinor: h.marketValueUsdMinor.toString(),
				...(h.grantDate ? { grantDate: h.grantDate } : {}),
				...(h.vestDate ? { vestDate: h.vestDate } : {}),
				...(h.taxTrack ? { taxTrack: h.taxTrack } : {}),
				accountNumber: data.accountNumber,
			},
		}))
	},
}

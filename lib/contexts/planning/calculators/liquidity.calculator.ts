import { type MoneyMinor, moneyMinor } from '@/lib/shared/types/money'

type CashPosition = {
	accountId: string
	balanceMinor: bigint
	currency: string
	asOfDate: string
}

type LiquidityInput = {
	cashPositions: CashPosition[]
}

type ConfidenceLevel = 'confirmed' | 'partial' | 'estimated' | 'missing'

type LiquidityResult = {
	totalNetIls: MoneyMinor
	cash: {
		totalIls: MoneyMinor
		byAccount: Array<{ accountId: string; balanceIls: MoneyMinor }>
	}
	confidence: ConfidenceLevel
	missingInputs: string[]
	assumptions: string[]
	asOf: string
}

export class LiquidityCalculatorV0 {
	compute(input: LiquidityInput): LiquidityResult {
		const missingInputs: string[] = ['equity_positions']
		const assumptions: string[] = []
		const byAccount: Array<{ accountId: string; balanceIls: MoneyMinor }> = []

		if (input.cashPositions.length === 0) {
			missingInputs.push('cash_positions')
			const zero = moneyMinor(0n, 'ILS')
			return {
				totalNetIls: zero,
				cash: {
					totalIls: zero,
					byAccount: [],
				},
				confidence: 'missing',
				missingInputs,
				assumptions,
				asOf: '',
			}
		}

		let totalMinor = 0n
		let latestDate = ''

		for (const pos of input.cashPositions) {
			if (pos.asOfDate > latestDate) {
				latestDate = pos.asOfDate
			}

			if (pos.currency !== 'ILS') {
				missingInputs.push(`fx_rate_${pos.currency}_ILS`)
				continue
			}

			totalMinor += pos.balanceMinor
			byAccount.push({
				accountId: pos.accountId,
				balanceIls: moneyMinor(pos.balanceMinor, 'ILS'),
			})
		}

		const totalIls = moneyMinor(totalMinor, 'ILS')

		return {
			totalNetIls: totalIls,
			cash: {
				totalIls,
				byAccount,
			},
			confidence: 'partial',
			missingInputs,
			assumptions,
			asOf: latestDate,
		}
	}
}

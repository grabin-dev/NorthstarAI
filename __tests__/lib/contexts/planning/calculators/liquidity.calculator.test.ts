import { describe, expect, it } from 'vitest'
import { LiquidityCalculatorV0 } from '@/lib/contexts/planning/calculators/liquidity.calculator'

describe('LiquidityCalculatorV0', () => {
	const calculator = new LiquidityCalculatorV0()

	it('sums cash positions across accounts', () => {
		const result = calculator.compute({
			cashPositions: [
				{
					accountId: 'acc-1',
					balanceMinor: 500000n,
					currency: 'ILS',
					asOfDate: '2026-04-01',
				},
				{
					accountId: 'acc-2',
					balanceMinor: 200000n,
					currency: 'ILS',
					asOfDate: '2026-04-01',
				},
			],
		})

		expect(result.totalNetIls.amountMinor).toBe(700000n)
		expect(result.totalNetIls.currency).toBe('ILS')
		expect(result.cash.totalIls.amountMinor).toBe(700000n)
		expect(result.cash.byAccount).toHaveLength(2)
		expect(result.confidence).toBe('partial')
		expect(result.missingInputs).toContain('equity_positions')
	})

	it('returns missing confidence when no positions', () => {
		const result = calculator.compute({
			cashPositions: [],
		})

		expect(result.totalNetIls.amountMinor).toBe(0n)
		expect(result.confidence).toBe('missing')
		expect(result.missingInputs).toContain('cash_positions')
		expect(result.missingInputs).toContain('equity_positions')
	})

	it('includes asOf date from most recent position', () => {
		const result = calculator.compute({
			cashPositions: [
				{
					accountId: 'acc-1',
					balanceMinor: 100000n,
					currency: 'ILS',
					asOfDate: '2026-03-15',
				},
				{
					accountId: 'acc-2',
					balanceMinor: 200000n,
					currency: 'ILS',
					asOfDate: '2026-04-20',
				},
			],
		})

		expect(result.asOf).toBe('2026-04-20')
	})
})

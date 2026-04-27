import { describe, expect, it } from 'vitest'
import { LiquidityCalculatorV0 } from '@/lib/contexts/planning/calculators/liquidity.calculator'

describe('LiquidityCalculatorV0', () => {
	const calculator = new LiquidityCalculatorV0()

	it('sums cash positions across accounts (same currency)', () => {
		const result = calculator.compute({
			reportingCurrency: 'ILS',
			cashPositions: [
				{ accountId: 'acc-1', balanceMinor: 500000n, currency: 'ILS', asOfDate: '2026-04-01' },
				{ accountId: 'acc-2', balanceMinor: 200000n, currency: 'ILS', asOfDate: '2026-04-01' },
			],
		})

		expect(result.totalNet.amountMinor).toBe(700000n)
		expect(result.cash.total.amountMinor).toBe(700000n)
		expect(result.cash.byAccount).toHaveLength(2)
		expect(result.confidence).toBe('partial')
		expect(result.missingInputs).toContain('equity_holdings')
	})

	it('returns missing confidence when no positions or holdings', () => {
		const result = calculator.compute({
			reportingCurrency: 'ILS',
			cashPositions: [],
		})

		expect(result.totalNet.amountMinor).toBe(0n)
		expect(result.confidence).toBe('missing')
		expect(result.missingInputs).toContain('cash_positions')
		expect(result.missingInputs).toContain('equity_holdings')
	})

	it('values vested equity using FMV × FX (NVDA → ILS)', () => {
		const result = calculator.compute({
			reportingCurrency: 'ILS',
			cashPositions: [],
			equityHoldings: [
				{
					grantId: 'g-1',
					instrument: 'NVDA',
					instrumentCurrency: 'USD',
					sharesVested: 1_000_000n /* 100.0000 */,
				},
			],
			fmvByInstrument: { NVDA: { instrumentCurrency: 'USD', priceMinor: 20_000n /* $200 */ } },
			fxRates: { USD_ILS: '3.7' },
		})

		// 100 × 200 × 3.7 = 74,000 ILS = 7,400,000 agorot
		expect(result.equity.total.amountMinor).toBe(7_400_000n)
		expect(result.totalNet.amountMinor).toBe(7_400_000n)
		expect(result.confidence).toBe('estimated')
		expect(result.equity.byGrant[0]?.instrument).toBe('NVDA')
	})

	it('works generically with any ticker and any reporting currency (AAPL → USD)', () => {
		// US user with AAPL grants reports in USD — no FX conversion needed.
		const result = calculator.compute({
			reportingCurrency: 'USD',
			cashPositions: [
				{ accountId: 'cash', balanceMinor: 10_000_00n /* $10,000 */, currency: 'USD', asOfDate: '2026-04-01' },
			],
			equityHoldings: [
				{
					grantId: 'g-1',
					instrument: 'AAPL',
					instrumentCurrency: 'USD',
					sharesVested: 500_000n /* 50.0000 */,
				},
			],
			fmvByInstrument: { AAPL: { instrumentCurrency: 'USD', priceMinor: 18_000n /* $180 */ } },
		})

		// 50 × $180 = $9,000 + $10,000 cash = $19,000 = 1,900,000 cents
		expect(result.equity.total.amountMinor).toBe(900_000n)
		expect(result.cash.total.amountMinor).toBe(1_000_000n)
		expect(result.totalNet.amountMinor).toBe(1_900_000n)
		expect(result.totalNet.currency).toBe('USD')
		// No FX conversion was needed, so no FX assumption was recorded.
		expect(result.assumptions.filter((a) => a.includes('USD_USD'))).toHaveLength(0)
	})

	it('combines cross-currency cash + equity', () => {
		const result = calculator.compute({
			reportingCurrency: 'ILS',
			cashPositions: [
				{ accountId: 'ils', balanceMinor: 100_000n /* ₪1000 */, currency: 'ILS', asOfDate: '2026-04-01' },
				{ accountId: 'usd', balanceMinor: 50_000n /* $500 */, currency: 'USD', asOfDate: '2026-04-01' },
			],
			equityHoldings: [
				{ grantId: 'g-1', instrument: 'NVDA', instrumentCurrency: 'USD', sharesVested: 100_000n /* 10 */ },
			],
			fmvByInstrument: { NVDA: { instrumentCurrency: 'USD', priceMinor: 10_000n /* $100 */ } },
			fxRates: { USD_ILS: '4.0' },
		})

		// cash ils 1000 + cash usd 500*4=2000 = 3000 ILS = 300_000 agorot
		// equity 10*$100*4 = $4000 = 14_000 ILS no wait → 10 × 100 × 4 = 4_000 ILS = 400_000 agorot
		expect(result.cash.total.amountMinor).toBe(300_000n)
		expect(result.equity.total.amountMinor).toBe(400_000n)
		expect(result.totalNet.amountMinor).toBe(700_000n)
	})

	it('flags missing FX rate as missingInputs entry', () => {
		const result = calculator.compute({
			reportingCurrency: 'ILS',
			cashPositions: [
				{ accountId: 'usd', balanceMinor: 50_000n, currency: 'USD', asOfDate: '2026-04-01' },
			],
			fxRates: {}, // no USD_ILS rate
		})
		expect(result.missingInputs).toContain('fx_rate_USD_ILS')
		expect(result.cash.total.amountMinor).toBe(0n)
	})

	it('includes asOf date from most recent position', () => {
		const result = calculator.compute({
			reportingCurrency: 'ILS',
			cashPositions: [
				{ accountId: 'a', balanceMinor: 100_000n, currency: 'ILS', asOfDate: '2026-03-15' },
				{ accountId: 'b', balanceMinor: 200_000n, currency: 'ILS', asOfDate: '2026-04-20' },
			],
		})
		expect(result.asOf).toBe('2026-04-20')
	})
})

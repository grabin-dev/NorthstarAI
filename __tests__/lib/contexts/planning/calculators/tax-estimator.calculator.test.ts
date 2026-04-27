import { describe, expect, it } from 'vitest'
import { estimateAnnualTax } from '@/lib/contexts/planning/calculators/tax-estimator.calculator'
import { ilJurisdictionPack } from '@/lib/contexts/planning/jurisdictions/IL/pack'

/**
 * Helper: convert ILS whole units to agorot (minor units).
 */
function ils(amount: number): bigint {
	return BigInt(Math.round(amount * 100))
}

describe('estimateAnnualTax', () => {
	describe('with IL jurisdiction pack (2025 rates)', () => {
		const pack = ilJurisdictionPack

		it('returns zero deductions for zero income', () => {
			const result = estimateAnnualTax(0n, pack, 2.25)
			expect(result.incomeTax).toBe(0n)
			expect(result.nationalInsurance).toBe(0n)
			expect(result.healthTax).toBe(0n)
			expect(result.totalDeductions).toBe(0n)
			expect(result.netIncome).toBe(0n)
			expect(result.effectiveRate).toBe(0)
		})

		it('throws for negative income', () => {
			expect(() => estimateAnnualTax(-100n, pack, 2.25)).toThrow(
				'grossIncome must be non-negative',
			)
		})

		it('applies only the first bracket for low income (60,000 ILS/yr)', () => {
			const gross = ils(60_000)
			const result = estimateAnnualTax(gross, pack, 2.25)

			// 60,000 ILS fully in first bracket (10%): 6,000 ILS gross tax
			// Credit deduction: 2.25 * 2,904 = 6,534 ILS
			// Income tax: max(6,000 - 6,534, 0) = 0
			expect(result.incomeTax).toBe(0n)
			expect(result.grossIncome).toBe(gross)
			expect(result.jurisdiction).toBe('IL')
			expect(result.creditPoints).toBe(2.25)
		})

		it('correctly calculates progressive tax for 120,000 ILS/yr with 2.25 credit points', () => {
			const gross = ils(120_000)
			const result = estimateAnnualTax(gross, pack, 2.25)

			// Bracket 1: 0 - 84,120 @ 10% = 8,412
			// Bracket 2: 84,120 - 120,000 @ 14% = 35,880 * 14% = 5,023.20
			// Gross tax: 8,412 + 5,023.20 = 13,435.20 ILS
			// Credit: 2.25 * 2,904 = 6,534 ILS
			// Net income tax: 13,435.20 - 6,534 = 6,901.20 ILS = 690,120 agorot
			expect(result.incomeTax).toBe(690_120n)

			// NI: 90,264 * 0.4% + (120,000 - 90,264) * 7.0%
			//   = 361.056 + 2,081.52 = 2,442.576 → 2,442 (bigint truncation)
			// We verify roughly — exact result depends on bigint rounding
			expect(result.nationalInsurance).toBeGreaterThan(ils(2_400))
			expect(result.nationalInsurance).toBeLessThan(ils(2_500))

			// Health: 90,264 * 3.1% + (120,000 - 90,264) * 5.0%
			//   = 2,798.184 + 1,486.80 = 4,284.984
			expect(result.healthTax).toBeGreaterThan(ils(4_250))
			expect(result.healthTax).toBeLessThan(ils(4_350))

			// Net income should be gross minus all deductions
			expect(result.netIncome).toBe(
				result.grossIncome - result.totalDeductions,
			)
			expect(result.totalDeductions).toBe(
				result.incomeTax + result.nationalInsurance + result.healthTax,
			)
		})

		it('correctly calculates for a typical tech salary (360,000 ILS/yr)', () => {
			const gross = ils(360_000)
			const result = estimateAnnualTax(gross, pack, 2.25)

			// Bracket 1: 84,120 @ 10%          =  8,412
			// Bracket 2: 36,600 @ 14%          =  5,124
			// Bracket 3: 73,080 @ 20%          = 14,616
			// Bracket 4: 75,480 @ 31%          = 23,398.80
			// Bracket 5: 90,720 @ 35%          = 31,752
			// Gross tax = 83,302.80 ILS
			// Credit: 6,534 ILS
			// Income tax: 76,768.80 ILS = 7,676,880 agorot
			expect(result.incomeTax).toBe(7_676_880n)

			// Effective rate should be reasonable for this income level (roughly 25-30%)
			expect(result.effectiveRate).toBeGreaterThan(24)
			expect(result.effectiveRate).toBeLessThan(32)
		})

		it('handles top bracket for very high income (1,000,000 ILS/yr)', () => {
			const gross = ils(1_000_000)
			const result = estimateAnnualTax(gross, pack, 2.25)

			// Some income falls in the 50% bracket
			// Effective rate should be high but below 50%
			expect(result.effectiveRate).toBeGreaterThan(35)
			expect(result.effectiveRate).toBeLessThan(50)
			expect(result.netIncome).toBeGreaterThan(0n)
		})

		it('caps national insurance at max insurable income', () => {
			// If gross is above the max insurable (588,360 ILS/yr),
			// NI should not grow linearly.
			const belowCap = estimateAnnualTax(ils(500_000), pack, 2.25)
			const aboveCap = estimateAnnualTax(ils(700_000), pack, 2.25)

			// NI for 700k should equal NI for 588,360 (capped)
			// since the last tier ceiling is 58,836,000 agorot = 588,360 ILS
			const atCap = estimateAnnualTax(ils(588_360), pack, 2.25)
			expect(aboveCap.nationalInsurance).toBe(atCap.nationalInsurance)

			// Below cap should be less than at cap
			expect(belowCap.nationalInsurance).toBeLessThan(atCap.nationalInsurance)
		})

		it('applies zero credit points correctly', () => {
			const gross = ils(84_120) // exactly first bracket
			const withCredits = estimateAnnualTax(gross, pack, 2.25)
			const noCredits = estimateAnnualTax(gross, pack, 0)

			// 84,120 * 10% = 8,412 gross tax
			// With 0 credits, income tax = 8,412
			expect(noCredits.incomeTax).toBe(ils(8_412))
			// With 2.25 credits, income tax = 8,412 - 6,534 = 1,878
			expect(withCredits.incomeTax).toBe(ils(1_878))
		})

		it('credit points do not make income tax negative', () => {
			// Very low income where credits exceed gross tax
			const result = estimateAnnualTax(ils(10_000), pack, 2.25)
			expect(result.incomeTax).toBe(0n)
		})

		it('defaults to 2.25 credit points when not specified', () => {
			const gross = ils(200_000)
			const withDefault = estimateAnnualTax(gross, pack)
			const explicit = estimateAnnualTax(gross, pack, 2.25)
			expect(withDefault.incomeTax).toBe(explicit.incomeTax)
		})

		it('returns consistent totals', () => {
			const result = estimateAnnualTax(ils(240_000), pack, 2.25)
			expect(result.totalDeductions).toBe(
				result.incomeTax + result.nationalInsurance + result.healthTax,
			)
			expect(result.netIncome).toBe(result.grossIncome - result.totalDeductions)
			expect(result.grossIncome).toBe(ils(240_000))
		})
	})
})

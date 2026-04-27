import { describe, expect, it } from 'vitest'
import { createEstimateTaxTool } from '@/lib/contexts/agent/tools/estimate-tax'

describe('estimate_tax tool', () => {
	const tool = createEstimateTaxTool()
	const ctx = { userId: 'user-1' }

	it('has correct name and description', () => {
		expect(tool.name).toBe('estimate_tax')
		expect(tool.description).toContain('income tax')
		expect(tool.description).toContain('national insurance')
	})

	it('returns formatted estimate for basic IL salary', async () => {
		const result = (await tool.execute(
			{ grossAnnualIncome: 240_000 },
			ctx,
		)) as Record<string, unknown>

		expect(result.jurisdiction).toBe('IL')
		expect(result.currency).toBe('ILS')
		expect(result.creditPoints).toBe(2.25)
		expect(result.grossIncome).toContain('240')
		expect(typeof result.effectiveRate).toBe('string')
		expect((result.effectiveRate as string).endsWith('%')).toBe(true)
		expect(result.raw).toBeDefined()

		const raw = result.raw as Record<string, string | undefined>
		expect(BigInt(raw.grossIncomeMinor!)).toBe(24_000_000n)
		expect(BigInt(raw.netIncomeMinor!)).toBeGreaterThan(0n)
		expect(BigInt(raw.totalDeductionsMinor!)).toBeGreaterThan(0n)
	})

	it('accepts custom credit points', async () => {
		const result2 = (await tool.execute(
			{ grossAnnualIncome: 240_000, creditPoints: 3.75 },
			ctx,
		)) as Record<string, unknown>

		const result225 = (await tool.execute(
			{ grossAnnualIncome: 240_000, creditPoints: 2.25 },
			ctx,
		)) as Record<string, unknown>

		const raw375 = result2.raw as Record<string, string | undefined>
		const raw225 = result225.raw as Record<string, string | undefined>

		// More credit points should mean lower income tax
		expect(BigInt(raw375.incomeTaxMinor!)).toBeLessThan(
			BigInt(raw225.incomeTaxMinor!),
		)
		// But NI and health tax should be the same
		expect(raw375.nationalInsuranceMinor).toBe(raw225.nationalInsuranceMinor)
		expect(raw375.healthTaxMinor).toBe(raw225.healthTaxMinor)
	})

	it('coerces string arguments (LLM compatibility)', async () => {
		// LLMs sometimes pass numbers as strings
		const result = (await tool.execute(
			{ grossAnnualIncome: '120000', creditPoints: '2.25' },
			ctx,
		)) as Record<string, unknown>

		expect(result.jurisdiction).toBe('IL')
		const raw = result.raw as Record<string, string | undefined>
		expect(BigInt(raw.grossIncomeMinor!)).toBe(12_000_000n)
	})

	it('defaults jurisdiction to IL', async () => {
		const result = (await tool.execute(
			{ grossAnnualIncome: 100_000 },
			ctx,
		)) as Record<string, unknown>

		expect(result.jurisdiction).toBe('IL')
	})

	it('returns net income less than gross', async () => {
		const result = (await tool.execute(
			{ grossAnnualIncome: 500_000 },
			ctx,
		)) as Record<string, unknown>

		const raw = result.raw as Record<string, string | undefined>
		const net = BigInt(raw.netIncomeMinor!)
		const gross = BigInt(raw.grossIncomeMinor!)
		expect(net).toBeLessThan(gross)
		expect(net).toBeGreaterThan(0n)
	})
})

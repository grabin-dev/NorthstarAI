import { z } from 'zod'
import type { ToolDefinition } from './types'
import { estimateAnnualTax } from '@/lib/contexts/planning/calculators/tax-estimator.calculator'
import { ilJurisdictionPack } from '@/lib/contexts/planning/jurisdictions/IL/pack'
import type { JurisdictionPack } from '@/lib/contexts/planning/jurisdictions/types'
import { formatMoney, moneyMinor } from '@/lib/shared/types/money'
import type { Currency } from '@/lib/shared/types/money'

const EstimateTaxSchema = z.object({
	/** Gross annual income in whole currency units (e.g. 240000 for 240,000 ILS). */
	grossAnnualIncome: z.coerce.number().positive(),
	/** Number of tax credit points. Defaults to 2.25 (standard Israeli resident). */
	creditPoints: z.coerce.number().min(0).optional(),
	/** Jurisdiction code. Defaults to 'IL'. */
	jurisdiction: z.enum(['IL']).optional(),
})

const JURISDICTION_PACKS: Record<string, JurisdictionPack> = {
	IL: ilJurisdictionPack,
}

function formatMinor(amountMinor: bigint, currency: Currency, locale: string): string {
	return formatMoney(moneyMinor(amountMinor, currency), locale)
}

export function createEstimateTaxTool(): ToolDefinition {
	return {
		name: 'estimate_tax',
		description:
			'Estimate annual income tax, national insurance (Bituach Leumi), and health tax ' +
			'for a given gross annual income. Currently supports Israeli (IL) jurisdiction. ' +
			'Returns a breakdown of deductions and net income.',
		schema: EstimateTaxSchema,
		async execute(args: unknown, _context: { userId: string }) {
			const parsed = EstimateTaxSchema.parse(args)
			const jurisdictionCode = parsed.jurisdiction ?? 'IL'
			const pack = JURISDICTION_PACKS[jurisdictionCode]

			if (!pack) {
				return {
					error: `Unsupported jurisdiction: ${jurisdictionCode}. Currently supported: ${Object.keys(JURISDICTION_PACKS).join(', ')}`,
				}
			}

			const creditPoints = parsed.creditPoints ?? 2.25
			// Convert whole currency units to minor units (agorot / cents)
			const grossMinor = BigInt(Math.round(parsed.grossAnnualIncome * 100))

			const estimate = estimateAnnualTax(grossMinor, pack, creditPoints)

			const currency = pack.currency as Currency
			const locale = pack.locale
			const fmt = (v: bigint) => formatMinor(v, currency, locale)

			return {
				jurisdiction: jurisdictionCode,
				currency: pack.currency,
				creditPoints,
				grossIncome: fmt(estimate.grossIncome),
				incomeTax: fmt(estimate.incomeTax),
				nationalInsurance: fmt(estimate.nationalInsurance),
				healthTax: fmt(estimate.healthTax),
				totalDeductions: fmt(estimate.totalDeductions),
				netIncome: fmt(estimate.netIncome),
				effectiveRate: `${estimate.effectiveRate}%`,
				// Include raw minor-unit values for downstream consumption
				raw: {
					grossIncomeMinor: estimate.grossIncome.toString(),
					incomeTaxMinor: estimate.incomeTax.toString(),
					nationalInsuranceMinor: estimate.nationalInsurance.toString(),
					healthTaxMinor: estimate.healthTax.toString(),
					totalDeductionsMinor: estimate.totalDeductions.toString(),
					netIncomeMinor: estimate.netIncome.toString(),
				},
			}
		},
	}
}

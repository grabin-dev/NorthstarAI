import type { JurisdictionPack, HealthTaxTier, NationalInsuranceTier } from '../jurisdictions/types'

export type TaxEstimate = {
	/** Gross annual income in minor units. */
	grossIncome: bigint
	/** Income tax after credit points, in minor units. */
	incomeTax: bigint
	/** Employee national insurance contribution in minor units. */
	nationalInsurance: bigint
	/** Health tax in minor units. */
	healthTax: bigint
	/** Sum of incomeTax + nationalInsurance + healthTax. */
	totalDeductions: bigint
	/** grossIncome - totalDeductions. */
	netIncome: bigint
	/** Effective tax rate as a percentage (0-100 scale, 2 decimal places). */
	effectiveRate: number
	/** Jurisdiction code used. */
	jurisdiction: string
	/** Number of credit points applied. */
	creditPoints: number
}

/**
 * Scale factor for percentage calculations to maintain precision with bigint.
 * We use 1_000_000 so that a rate of 7.0% becomes 7_000_000 / 100_000_000
 * which gives us enough precision for decimal rates like 0.4%.
 */
const RATE_SCALE = 1_000_000n
const RATE_DIVISOR = 100n * RATE_SCALE // ratePct is 0-100, so divide by 100 after scaling

/**
 * Apply a percentage rate to an amount using bigint-safe integer arithmetic.
 * ratePct is a number like 10 (for 10%) or 0.4 (for 0.4%).
 */
function applyRate(amountMinor: bigint, ratePct: number): bigint {
	const rateScaled = BigInt(Math.round(ratePct * Number(RATE_SCALE)))
	return (amountMinor * rateScaled) / RATE_DIVISOR
}

/**
 * Compute progressive (marginal) income tax from ordered brackets.
 * Returns the gross tax before credit-point deductions.
 */
function computeProgressiveTax(
	grossMinor: bigint,
	brackets: JurisdictionPack['taxBrackets'],
): bigint {
	let tax = 0n
	let remaining = grossMinor

	for (const bracket of brackets) {
		if (remaining <= 0n) break

		const bracketFloor = bracket.fromMinor
		const bracketCeiling = bracket.toMinor

		// Width of this bracket
		const width =
			bracketCeiling !== null ? bracketCeiling - bracketFloor : remaining

		const taxableInBracket = remaining < width ? remaining : width
		tax += applyRate(taxableInBracket, bracket.ratePct)
		remaining -= taxableInBracket
	}

	return tax
}

/**
 * Compute tiered social contributions (Bituach Leumi or Health Tax).
 * Tiers have a ceiling; income above the last ceiling is not taxed.
 */
function computeTieredContribution(
	grossMinor: bigint,
	tiers: ReadonlyArray<NationalInsuranceTier | HealthTaxTier>,
): bigint {
	let total = 0n
	let consumed = 0n

	for (const tier of tiers) {
		if (consumed >= grossMinor) break

		const ceiling = tier.ceilingMinor
		const tierTop = ceiling !== null ? ceiling : grossMinor
		const taxableTop = tierTop < grossMinor ? tierTop : grossMinor
		const taxableInTier = taxableTop - consumed

		if (taxableInTier <= 0n) {
			consumed = tierTop
			continue
		}

		total += applyRate(taxableInTier, tier.ratePct)
		consumed = taxableTop
	}

	return total
}

/**
 * Estimate annual tax for a given gross income under a jurisdiction pack.
 *
 * @param grossIncome  Annual gross income in minor units (e.g. agorot for ILS).
 * @param jurisdiction The jurisdiction pack containing brackets and rates.
 * @param creditPoints Number of tax credit points (Israeli: 2.25 for a single male, etc.).
 *                     Defaults to 2.25 (standard Israeli resident).
 */
export function estimateAnnualTax(
	grossIncome: bigint,
	jurisdiction: JurisdictionPack,
	creditPoints = 2.25,
): TaxEstimate {
	if (grossIncome < 0n) {
		throw new Error('grossIncome must be non-negative')
	}

	// 1. Progressive income tax
	const grossTax = computeProgressiveTax(grossIncome, jurisdiction.taxBrackets)

	// 2. Apply credit points (cannot reduce tax below zero)
	const creditDeduction = BigInt(Math.round(creditPoints * Number(jurisdiction.creditPointValue)))
	const incomeTax = grossTax > creditDeduction ? grossTax - creditDeduction : 0n

	// 3. National Insurance (employee portion)
	const nationalInsurance = computeTieredContribution(
		grossIncome,
		jurisdiction.nationalInsuranceRates.employee,
	)

	// 4. Health tax
	const healthTax = computeTieredContribution(grossIncome, jurisdiction.healthTaxTiers)

	// 5. Totals
	const totalDeductions = incomeTax + nationalInsurance + healthTax
	const netIncome = grossIncome - totalDeductions

	// Effective rate as percentage with 2 decimal precision
	const effectiveRate =
		grossIncome > 0n
			? Math.round((Number(totalDeductions) / Number(grossIncome)) * 10_000) / 100
			: 0

	return {
		grossIncome,
		incomeTax,
		nationalInsurance,
		healthTax,
		totalDeductions,
		netIncome,
		effectiveRate,
		jurisdiction: jurisdiction.code,
		creditPoints,
	}
}

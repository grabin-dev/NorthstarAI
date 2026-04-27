/**
 * Jurisdiction pack — encapsulates all locale-specific tax rules, brackets,
 * social-insurance rates and thresholds for a single country.
 *
 * All monetary values are in **minor units** of the jurisdiction's currency
 * (e.g. agorot for ILS, cents for USD).
 */
export type TaxBracket = {
	/** Lower bound (inclusive) in annual minor units. */
	fromMinor: bigint
	/** Upper bound (inclusive) in annual minor units.  `null` = unlimited. */
	toMinor: bigint | null
	/** Marginal rate as a percentage (e.g. 10 means 10%). */
	ratePct: number
}

export type NationalInsuranceTier = {
	/** Rate as a percentage for income up to / above the threshold. */
	ratePct: number
	/** Annual ceiling in minor units. `null` = no ceiling (applies to remainder). */
	ceilingMinor: bigint | null
}

export type NationalInsuranceRates = {
	employee: NationalInsuranceTier[]
	employer: NationalInsuranceTier[]
	/** Monthly maximum insurable income in minor units. */
	maxInsurableMonthlyMinor: bigint
}

export type HealthTaxTier = {
	ratePct: number
	/** Annual ceiling in minor units. `null` = no ceiling. */
	ceilingMinor: bigint | null
}

export type JurisdictionPack = {
	/** ISO-style jurisdiction code: 'IL', 'US', 'UK', 'CA'. */
	code: string
	/** Progressive income-tax brackets (ordered ascending). */
	taxBrackets: TaxBracket[]
	/** Value of one tax credit point in annual minor units. */
	creditPointValue: bigint
	/** National insurance / social security contribution rates. */
	nationalInsuranceRates: NationalInsuranceRates
	/** Health tax tiers (ordered ascending). */
	healthTaxTiers: HealthTaxTier[]
	/** ISO 4217 currency code. */
	currency: string
	/** Default locale string (BCP 47). */
	locale: string
}

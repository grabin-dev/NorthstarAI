import type { JurisdictionPack } from '../types'

/**
 * Israel 2025 jurisdiction pack.
 *
 * Sources:
 * - Income tax brackets: Israeli Income Tax Ordinance, 2025 update
 * - Credit point value: 2,904 ILS/year (242 ILS/month) for 2025
 * - Bituach Leumi (National Insurance): employee rates for salaried workers
 * - Health tax: employee rates for salaried workers
 *
 * All monetary values in agorot (ILS minor units, 1 ILS = 100 agorot).
 * Bracket boundaries are annual amounts.
 *
 * 2025 monthly brackets (converted to annual below):
 *   0 –  7,010  ILS/mo  →  0 –  84,120/yr   = 10%
 *   7,011 – 10,060       → 84,120 – 120,720  = 14%
 *  10,061 – 16,150       → 120,720 – 193,800 = 20%
 *  16,151 – 22,440       → 193,800 – 269,280 = 31%
 *  22,441 – 46,690       → 269,280 – 560,280 = 35%
 *  46,691 – 60,130       → 560,280 – 721,560 = 47%
 *  60,131+                → 721,560+          = 50%
 *
 * National Insurance (employee, salaried, 2025):
 *   Up to 60% of average wage (7,522 ILS/mo = 90,264/yr): 0.40%
 *   From 60% to max insurable (49,030 ILS/mo = 588,360/yr): 7.00%
 *   (The "reduced" rate of 3.50% is the blended; we model the two tiers.)
 *
 * Health tax (employee, salaried, 2025):
 *   Up to 60% of average wage: 3.10%
 *   Above 60% of average wage up to max insurable: 5.00%
 */
export const ilJurisdictionPack: JurisdictionPack = {
	code: 'IL',

	taxBrackets: [
		{ fromMinor: 0n, toMinor: 8_412_000n, ratePct: 10 },
		{ fromMinor: 8_412_000n, toMinor: 12_072_000n, ratePct: 14 },
		{ fromMinor: 12_072_000n, toMinor: 19_380_000n, ratePct: 20 },
		{ fromMinor: 19_380_000n, toMinor: 26_928_000n, ratePct: 31 },
		{ fromMinor: 26_928_000n, toMinor: 56_028_000n, ratePct: 35 },
		{ fromMinor: 56_028_000n, toMinor: 72_156_000n, ratePct: 47 },
		{ fromMinor: 72_156_000n, toMinor: null, ratePct: 50 },
	],

	// 2,904 ILS/year = 290,400 agorot
	creditPointValue: 290_400n,

	nationalInsuranceRates: {
		employee: [
			// Up to 60% of average wage (7,522 ILS/mo → 90,264 ILS/yr = 9,026,400 agorot/yr)
			{ ratePct: 0.4, ceilingMinor: 9_026_400n },
			// From threshold to max insurable (49,030 ILS/mo → 588,360 ILS/yr = 58,836,000 agorot/yr)
			{ ratePct: 7.0, ceilingMinor: 58_836_000n },
		],
		employer: [
			{ ratePct: 3.55, ceilingMinor: 9_026_400n },
			{ ratePct: 7.6, ceilingMinor: 58_836_000n },
		],
		// 49,030 ILS/mo = 4,903,000 agorot/mo
		maxInsurableMonthlyMinor: 4_903_000n,
	},

	healthTaxTiers: [
		// Up to 60% of average wage
		{ ratePct: 3.1, ceilingMinor: 9_026_400n },
		// Above threshold up to max insurable
		{ ratePct: 5.0, ceilingMinor: 58_836_000n },
	],

	currency: 'ILS',
	locale: 'he-IL',
}

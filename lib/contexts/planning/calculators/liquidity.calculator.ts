import { type Currency, type MoneyMinor, moneyMinor } from '@/lib/shared/types/money'

type CashPosition = {
	accountId: string
	balanceMinor: bigint
	currency: Currency
	asOfDate: string
}

type EquityHolding = {
	grantId: string
	instrument: string
	instrumentCurrency: Currency // currency of the FMV quote, NOT necessarily reporting
	sharesVested: bigint // × 10000 (4-decimal precision)
}

/** Per-instrument FMV quote. Money in minor units of `currency`. */
type FmvQuote = { instrumentCurrency: Currency; priceMinor: bigint }

type LiquidityInput = {
	/** Currency the result is expressed in. Comes from user prefs (locale default). */
	reportingCurrency: Currency
	cashPositions: CashPosition[]
	equityHoldings?: EquityHolding[]
	/**
	 * Per-instrument FMV. Phase 2 proper will fetch from a price feed; v1
	 * accepts it as an input so the dashboard works deterministically.
	 */
	fmvByInstrument?: Record<string, FmvQuote>
	/**
	 * FX rates as decimal strings keyed by `${source}_${target}` (e.g.
	 * "USD_ILS": "3.7"). Same-currency pairs are implicitly 1.0 and don't
	 * need to be in the map.
	 */
	fxRates?: Record<string, string>
}

type ConfidenceLevel = 'confirmed' | 'partial' | 'estimated' | 'missing'

type LiquidityResult = {
	reportingCurrency: Currency
	totalNet: MoneyMinor
	cash: {
		total: MoneyMinor
		byAccount: Array<{ accountId: string; balance: MoneyMinor }>
	}
	equity: {
		total: MoneyMinor
		byGrant: Array<{
			grantId: string
			instrument: string
			sharesVested: bigint
			value: MoneyMinor
		}>
	}
	confidence: ConfidenceLevel
	missingInputs: string[]
	assumptions: string[]
	asOf: string
}

/**
 * Liquidity v1 — cash + vested-but-unsold equity, generic across tickers and
 * currencies. Reporting currency comes from caller (user prefs / locale default).
 *
 * Phase 2 proper will swap `fmvByInstrument` and `fxRates` for real price-feed
 * and FX-feed clients. Today they're plumbed as inputs so the dashboard works
 * deterministically with values from env vars.
 */
export class LiquidityCalculatorV0 {
	compute(input: LiquidityInput): LiquidityResult {
		const missingInputs: string[] = []
		const assumptions: string[] = []
		const reporting = input.reportingCurrency
		const fxRates = input.fxRates ?? {}

		const fxTo = (
			amountMinor: bigint,
			fromCurrency: Currency,
		): { value: bigint; ok: boolean; missingRate?: string } => {
			if (fromCurrency === reporting) return { value: amountMinor, ok: true }
			const key = `${fromCurrency}_${reporting}`
			const rate = fxRates[key]
			if (!rate) return { value: 0n, ok: false, missingRate: key }
			// Both sides are minor units of their own currency, so the unit-of-account
			// scale cancels and we just multiply by the fx rate.
			const scale = 10_000n
			const rateScaled = BigInt(Math.round(Number(rate) * Number(scale)))
			return { value: (amountMinor * rateScaled) / scale, ok: true }
		}

		// Cash side -----------------------------------------------------------
		const byAccount: Array<{ accountId: string; balance: MoneyMinor }> = []
		let cashTotalMinor = 0n
		let latestDate = ''
		for (const pos of input.cashPositions) {
			if (pos.asOfDate > latestDate) latestDate = pos.asOfDate
			const conv = fxTo(pos.balanceMinor, pos.currency)
			if (!conv.ok) {
				missingInputs.push(`fx_rate_${conv.missingRate}`)
				continue
			}
			cashTotalMinor += conv.value
			byAccount.push({
				accountId: pos.accountId,
				balance: moneyMinor(conv.value, reporting),
			})
		}
		if (input.cashPositions.length === 0) missingInputs.push('cash_positions')

		// Equity side ---------------------------------------------------------
		const byGrant: LiquidityResult['equity']['byGrant'] = []
		let equityTotal = 0n
		const holdings = input.equityHoldings ?? []
		const fmvMap = input.fmvByInstrument ?? {}

		if (holdings.length === 0) {
			missingInputs.push('equity_holdings')
		} else {
			// Fixed-point integer math:
			//   shares (in instrument units) = sharesScaled / 10_000
			//   instrument-currency value  = shares × priceMinor / 100  (priceMinor is minor units, e.g. cents)
			//   reporting-currency minor   = above × FX rate
			//
			// Per-grant: take FMV in instrument's currency and the FX rate from that
			// currency to reporting; accumulate.
			for (const h of holdings) {
				const quote = fmvMap[h.instrument]
				if (!quote || quote.priceMinor <= 0n || h.sharesVested <= 0n) {
					if (!quote) missingInputs.push(`fmv_${h.instrument}`)
					continue
				}
				// First compute value in instrument's own currency (in MINOR units of that currency).
				//   sharesScaled (×10000) × priceMinor (×100 of currency)
				//   ÷ 10000 → value in currency-minor (×100 of currency)
				const valueInInstrumentMinor = (h.sharesVested * quote.priceMinor) / 10_000n
				const conv = fxTo(valueInInstrumentMinor, quote.instrumentCurrency)
				if (!conv.ok) {
					missingInputs.push(`fx_rate_${conv.missingRate}`)
					continue
				}
				if (quote.instrumentCurrency !== reporting) {
					const fxKey = `${quote.instrumentCurrency}_${reporting}`
					const rate = fxRates[fxKey]
					assumptions.push(`${fxKey}=${rate} (configured, not market-fed)`)
				}
				equityTotal += conv.value
				byGrant.push({
					grantId: h.grantId,
					instrument: h.instrument,
					sharesVested: h.sharesVested,
					value: moneyMinor(conv.value, reporting),
				})
			}
			if (Object.keys(fmvMap).length === 0) missingInputs.push('fmv_prices')
		}

		// Confidence ---------------------------------------------------------
		let confidence: ConfidenceLevel
		if (cashTotalMinor === 0n && equityTotal === 0n) {
			confidence = 'missing'
		} else if (equityTotal > 0n) {
			confidence = 'estimated' // FMV + FX configured, not market-fed
		} else {
			confidence = 'partial'
		}

		return {
			reportingCurrency: reporting,
			totalNet: moneyMinor(cashTotalMinor + equityTotal, reporting),
			cash: { total: moneyMinor(cashTotalMinor, reporting), byAccount },
			equity: { total: moneyMinor(equityTotal, reporting), byGrant },
			confidence,
			missingInputs,
			assumptions,
			asOf: latestDate,
		}
	}
}

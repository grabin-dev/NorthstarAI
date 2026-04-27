import type { Currency } from '@/lib/shared/types/money'

/** Quote shape consumed by the liquidity calculator. */
export type FmvQuote = { instrumentCurrency: Currency; priceMinor: bigint }

const CURRENCIES: Currency[] = ['ILS', 'USD', 'EUR', 'GBP', 'CAD']

/**
 * Read FMV quotes from env vars. Pattern:
 *   FMV_<CURRENCY>_<TICKER>=<minor-units>
 * e.g. FMV_USD_NVDA=18000 (means $180.00 per share)
 *      FMV_EUR_SAP=14500  (means €145.00 per share)
 */
export function readFmvFromEnv(env = process.env): Record<string, FmvQuote> {
	const out: Record<string, FmvQuote> = {}
	for (const [k, v] of Object.entries(env)) {
		if (!v) continue
		const m = k.match(/^FMV_([A-Z]{3})_([A-Z0-9.\-]+)$/)
		if (!m) continue
		const [, currency, ticker] = m
		if (!currency || !ticker || !CURRENCIES.includes(currency as Currency)) continue
		const priceMinor = safeBigint(v)
		if (priceMinor === null) continue
		out[ticker] = { instrumentCurrency: currency as Currency, priceMinor }
	}
	return out
}

/**
 * Read FX rates from env vars. Pattern:
 *   FX_<SRC>_<TGT>=<decimal>
 * e.g. FX_USD_ILS=3.7
 *      FX_EUR_USD=1.05
 */
export function readFxFromEnv(env = process.env): Record<string, string> {
	const out: Record<string, string> = {}
	for (const [k, v] of Object.entries(env)) {
		if (!v) continue
		const m = k.match(/^FX_([A-Z]{3})_([A-Z]{3})$/)
		if (!m) continue
		const key = `${m[1]}_${m[2]}`
		out[key] = v
	}
	return out
}

function safeBigint(s: string): bigint | null {
	try {
		const n = Math.round(Number(s))
		if (!Number.isFinite(n)) return null
		return BigInt(n)
	} catch {
		return null
	}
}

import { z } from 'zod'

export const CurrencySchema = z.enum(['ILS', 'USD', 'EUR', 'GBP', 'CAD'])
export type Currency = z.infer<typeof CurrencySchema>

export const MoneyMinorSchema = z.object({
	amountMinor: z.coerce.bigint(),
	currency: CurrencySchema,
})
export type MoneyMinor = z.infer<typeof MoneyMinorSchema>

export function moneyMinor(amountMinor: bigint, currency: Currency): MoneyMinor {
	return { amountMinor, currency }
}

export function addMoney(a: MoneyMinor, b: MoneyMinor): MoneyMinor {
	if (a.currency !== b.currency) {
		throw new Error(`Currency mismatch: ${a.currency} vs ${b.currency}`)
	}
	return { amountMinor: a.amountMinor + b.amountMinor, currency: a.currency }
}

export function subtractMoney(a: MoneyMinor, b: MoneyMinor): MoneyMinor {
	if (a.currency !== b.currency) {
		throw new Error(`Currency mismatch: ${a.currency} vs ${b.currency}`)
	}
	return { amountMinor: a.amountMinor - b.amountMinor, currency: a.currency }
}

const CURRENCY_SYMBOLS: Record<Currency, string> = {
	ILS: '₪',
	USD: '$',
	EUR: '€',
	GBP: '£',
	CAD: 'CA$',
}

const LOCALE_MAP: Record<string, string> = {
	'he-IL': 'he-IL',
	en: 'en-US',
}

export function formatMoney(m: MoneyMinor, locale: string): string {
	const resolvedLocale = LOCALE_MAP[locale] ?? locale
	const symbol = CURRENCY_SYMBOLS[m.currency]
	const value = Number(m.amountMinor) / 100
	const formatted = new Intl.NumberFormat(resolvedLocale, {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	}).format(value)
	return `${symbol}${formatted}`
}

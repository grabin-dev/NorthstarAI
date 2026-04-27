import type { Currency } from './money'

/**
 * Default reporting currency for a given user locale. Phase 2 will add a
 * `users.reportingCurrency` column for explicit user override; until then,
 * derive at request time from `users.locale`.
 *
 * Heuristic, not normative — `en` alone is ambiguous; we pick USD.
 */
export function localeToReportingCurrency(locale: string): Currency {
	const tag = locale.toLowerCase()
	if (tag.startsWith('he')) return 'ILS'
	if (tag.startsWith('en-gb')) return 'GBP'
	if (tag.startsWith('en')) return 'USD'
	if (tag.startsWith('de') || tag.startsWith('fr') || tag.startsWith('es') || tag.startsWith('it')) {
		return 'EUR'
	}
	return 'USD'
}

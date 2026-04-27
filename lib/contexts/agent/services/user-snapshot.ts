import type { IDocumentRepository } from '@/lib/contexts/ingestion/repositories/document.repository'
import type { IFinancialEventRepository } from '@/lib/contexts/finance/repositories/financial-event.repository'
import type { FinancialEvent } from '@/lib/contexts/finance/domain/types'
import type { Document } from '@/lib/contexts/ingestion/domain/types'

/** Expected form schemaKeys per jurisdiction. */
const EXPECTED_FORMS: Record<string, string[]> = {
	IL: ['form_106', 'schwab_holdings', 'trustee_statement'],
}

/** Currency symbols for compact display. */
const SYMBOLS: Record<string, string> = {
	ILS: '\u20AA',
	USD: '$',
	EUR: '\u20AC',
	GBP: '\u00A3',
	CAD: 'CA$',
}

/** Format a minor-unit bigint amount as a compact string (no decimals for large amounts). */
export function formatCompact(amountMinor: bigint, currency: string): string {
	const symbol = SYMBOLS[currency] ?? currency
	const value = Number(amountMinor) / 100
	if (value === 0) return `${symbol}0`
	const formatted = value >= 1000
		? new Intl.NumberFormat('en', { maximumFractionDigits: 0 }).format(value)
		: new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
	return `${symbol}${formatted}`
}

type GroupKey = `${number}|${string}|${string}|${string}`

type GroupEntry = {
	year: number
	category: string
	kind: string
	currency: string
	total: bigint
	counterparty: string | null
	count: number
}

function groupEvents(events: FinancialEvent[]): Map<GroupKey, GroupEntry> {
	const groups = new Map<GroupKey, GroupEntry>()
	for (const e of events) {
		const year = e.taxYear ?? new Date(e.eventDate).getFullYear()
		const key: GroupKey = `${year}|${e.category}|${e.kind}|${e.currency}`
		const existing = groups.get(key)
		if (existing) {
			existing.total += e.amountMinor
			existing.count += 1
			if (e.counterparty && !existing.counterparty) {
				existing.counterparty = e.counterparty
			}
		} else {
			groups.set(key, {
				year,
				category: e.category,
				kind: e.kind,
				currency: e.currency,
				total: e.amountMinor,
				counterparty: e.counterparty,
				count: 1,
			})
		}
	}
	return groups
}

function formatDocSummary(docs: Document[]): string {
	if (docs.length === 0) return 'Documents: none uploaded yet'
	const parts = docs
		.filter((d) => d.detectedDocType)
		.slice(0, 10)
		.map((d) => `${d.detectedDocType}${d.detectedYear ? ` ${d.detectedYear}` : ''}`)
	const uniqueParts = [...new Set(parts)]
	return `Documents: ${docs.length} uploaded (${uniqueParts.join(', ') || 'unclassified'})`
}

function formatMissingForms(
	docs: Document[],
	jurisdiction: string,
	targetYear: number,
): string {
	const expected = EXPECTED_FORMS[jurisdiction] ?? []
	if (expected.length === 0) return ''
	const existing = new Set(
		docs.filter((d) => d.detectedYear === targetYear).map((d) => d.detectedDocType),
	)
	const missing = expected.filter((key) => !existing.has(key))
	if (missing.length === 0) return ''
	return `Missing for ${targetYear}: ${missing.join(', ')}`
}

function formatYearSummary(
	year: number,
	entries: GroupEntry[],
): string[] {
	const lines: string[] = []

	const incomeEntries = entries.filter((e) => e.category === 'income')
	if (incomeEntries.length > 0) {
		const parts = incomeEntries.map((e) => {
			const label = e.kind.replace(/_/g, ' ')
			const cp = e.counterparty ? ` (${e.counterparty})` : ''
			return `${formatCompact(e.total, e.currency)} ${label}${cp}`
		})
		lines.push(`Income ${year}: ${parts.join(', ')}`)
	}

	const taxEntries = entries.filter((e) => e.category === 'tax')
	if (taxEntries.length > 0) {
		const parts = taxEntries.map((e) => {
			const label = e.kind.replace(/_/g, ' ')
			return `${formatCompact(e.total, e.currency)} ${label}`
		})
		lines.push(`Tax ${year}: ${parts.join(', ')}`)
	}

	const equityEntries = entries.filter(
		(e) => e.category === 'equity' || e.kind.includes('rsu') || e.kind.includes('grant'),
	)
	if (equityEntries.length > 0) {
		const parts = equityEntries
			.filter((e) => e.category === 'equity')
			.map((e) => `${e.count} ${e.kind.replace(/_/g, ' ')}`)
		if (parts.length > 0) {
			lines.push(`Equity: ${parts.join(', ')}`)
		}
	}

	return lines
}

export async function buildUserSnapshot(input: {
	userId: string
	financialEventRepo: IFinancialEventRepository
	docRepo: IDocumentRepository
	jurisdiction?: string
}): Promise<string> {
	const { userId, financialEventRepo, docRepo, jurisdiction = 'IL' } = input

	// Two parallel queries — one per repo
	const [docs, events] = await Promise.all([
		docRepo.findByUserId(userId, { limit: 30 }),
		financialEventRepo.findByUser(userId),
	])

	if (docs.length === 0 && events.length === 0) {
		return 'No financial data yet. Ask the user to upload their Form 106 or other documents.'
	}

	const lines: string[] = []

	// --- Documents ---
	lines.push(formatDocSummary(docs))

	// --- Missing forms for the most recent tax year ---
	const currentYear = new Date().getFullYear()
	const targetYear = currentYear - 1
	const missingLine = formatMissingForms(docs, jurisdiction, targetYear)
	if (missingLine) lines.push(missingLine)

	// --- Financial events grouped by year ---
	if (events.length > 0) {
		const groups = groupEvents(events)

		// Collect by year
		const byYear = new Map<number, GroupEntry[]>()
		for (const entry of groups.values()) {
			const arr = byYear.get(entry.year) ?? []
			arr.push(entry)
			byYear.set(entry.year, arr)
		}

		// Sort years descending, show at most 3
		const years = [...byYear.keys()].sort((a, b) => b - a).slice(0, 3)
		for (const year of years) {
			const yearLines = formatYearSummary(year, byYear.get(year)!)
			lines.push(...yearLines)
		}

		const coveredYears = years.join(', ')
		const allYears = [...byYear.keys()].sort((a, b) => b - a)
		const uncoveredYears = allYears.filter((y) => !years.includes(y))
		if (uncoveredYears.length > 0) {
			lines.push(`Older data available for: ${uncoveredYears.join(', ')}`)
		} else if (allYears.length <= 3) {
			// Mention if there's no data for earlier years
			const earliestYear = Math.min(...allYears)
			if (earliestYear > currentYear - 3) {
				lines.push(`No data for ${earliestYear - 1} or earlier.`)
			}
		}
	}

	return lines.join('\n')
}

import { Receipt } from 'lucide-react'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { EmptyState } from '@/components/ds/empty-state'
import { KpiCard } from '@/components/ds/kpi-card'
import { MoneyAmount } from '@/components/ds/money-amount'
import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'
import { localeToReportingCurrency } from '@/lib/shared/types/locale-currency'
import { type Currency, CurrencySchema, moneyMinor } from '@/lib/shared/types/money'

import { TaxYearSelector } from './year-selector'

export default async function TaxesPage({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
	const t = await getTranslations('taxes')

	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) redirect('/sign-in')

	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) redirect('/sign-in')

	const reportingCurrency: Currency = localeToReportingCurrency(user.locale)

	// Fetch all tax events (no year filter) to discover available years
	const allTaxEvents = await container.financeService.getAllTaxEvents(user.id)

	const yearsSet = new Set(
		allTaxEvents
			.map((e) => e.taxYear ?? Number(e.eventDate.slice(0, 4)))
			.filter((y) => Number.isFinite(y) && y > 0),
	)
	const years = [...yearsSet].sort((a, b) => b - a)

	const params = await searchParams
	const yearParam = typeof params.year === 'string' ? Number(params.year) : undefined
	const selectedYear = yearParam && years.includes(yearParam) ? yearParam : years[0]

	// Fetch tax events for the selected year
	const yearTaxEvents = selectedYear
		? await container.financeService.getTaxSummary(user.id, selectedYear)
		: []

	// Sum by kind
	const sumByKind = new Map<string, bigint>()
	let totalWithheld = 0n
	let currency: Currency = reportingCurrency

	for (const evt of yearTaxEvents) {
		const current = sumByKind.get(evt.kind) ?? 0n
		sumByKind.set(evt.kind, current + evt.amountMinor)
		totalWithheld += evt.amountMinor
		// Use currency from events when available
		const parsed = CurrencySchema.safeParse(evt.currency)
		if (parsed.success) currency = parsed.data
	}

	const hasData = yearTaxEvents.length > 0

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between gap-4">
				<h2 className="text-2xl font-bold">{t('title')}</h2>
				{years.length > 0 && selectedYear != null && (
					<TaxYearSelector years={years} selected={selectedYear} />
				)}
			</div>

			{!hasData ? (
				<EmptyState
					icon={Receipt}
					title={t('empty')}
					description={t('emptyDescription')}
				/>
			) : (
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
					<KpiCard
						label={t('totalTaxWithheld')}
						value={
							<MoneyAmount value={moneyMinor(totalWithheld, currency)} size="lg" />
						}
						icon={Receipt}
						confidence={totalWithheld > 0n ? 'confirmed' : 'missing'}
					/>
					<KpiCard
						label={t('incomeTax')}
						value={
							<MoneyAmount
								value={moneyMinor(sumByKind.get('income_tax') ?? 0n, currency)}
								size="lg"
							/>
						}
						confidence={sumByKind.has('income_tax') ? 'confirmed' : 'missing'}
					/>
					<KpiCard
						label={t('bituachLeumi')}
						value={
							<MoneyAmount
								value={moneyMinor(sumByKind.get('bituach_leumi') ?? 0n, currency)}
								size="lg"
							/>
						}
						confidence={sumByKind.has('bituach_leumi') ? 'confirmed' : 'missing'}
					/>
					<KpiCard
						label={t('healthTax')}
						value={
							<MoneyAmount
								value={moneyMinor(sumByKind.get('health_tax') ?? 0n, currency)}
								size="lg"
							/>
						}
						confidence={sumByKind.has('health_tax') ? 'confirmed' : 'missing'}
					/>
				</div>
			)}
		</div>
	)
}

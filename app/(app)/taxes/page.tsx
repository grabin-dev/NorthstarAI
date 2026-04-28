import { Receipt } from 'lucide-react'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { TaxBracketChart, type TaxBracketDatum } from '@/components/charts/tax-bracket-chart'
import { TaxWaterfallChart, type TaxWaterfallInput } from '@/components/charts/tax-waterfall-chart'
import { EmptyState } from '@/components/ds/empty-state'
import { KpiCard } from '@/components/ds/kpi-card'
import { MoneyAmount } from '@/components/ds/money-amount'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ilJurisdictionPack } from '@/lib/contexts/planning/jurisdictions/IL/pack'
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
	const [allTaxEvents, allIncomeEvents] = await Promise.all([
		container.financeService.getAllTaxEvents(user.id),
		container.financeService.getAllIncomeEvents(user.id),
	])

	const yearsSet = new Set([
		...allTaxEvents
			.map((e) => e.taxYear ?? Number(e.eventDate.slice(0, 4)))
			.filter((y) => Number.isFinite(y) && y > 0),
		...allIncomeEvents
			.map((e) => Number(e.eventDate.slice(0, 4)))
			.filter((y) => Number.isFinite(y) && y > 0),
	])
	const years = [...yearsSet].sort((a, b) => b - a)

	const params = await searchParams
	const yearParam = typeof params.year === 'string' ? Number(params.year) : undefined
	const selectedYear = yearParam && years.includes(yearParam) ? yearParam : years[0]

	// Fetch tax and income events for the selected year
	const [yearTaxEvents, yearIncomeEvents] = selectedYear
		? await Promise.all([
				container.financeService.getTaxSummary(user.id, selectedYear),
				container.financeService.getIncomeByYear(user.id, selectedYear),
			])
		: [[], []]

	// Sum by kind (taxes)
	const sumByKind = new Map<string, bigint>()
	let totalWithheld = 0n
	let currency: Currency = reportingCurrency

	for (const evt of yearTaxEvents) {
		const current = sumByKind.get(evt.kind) ?? 0n
		sumByKind.set(evt.kind, current + evt.amountMinor)
		totalWithheld += evt.amountMinor
		const parsed = CurrencySchema.safeParse(evt.currency)
		if (parsed.success) currency = parsed.data
	}

	// Gross income for the year
	const grossIncome = yearIncomeEvents.reduce((sum, e) => sum + e.amountMinor, 0n)
	const netIncome = grossIncome - totalWithheld

	const hasData = yearTaxEvents.length > 0

	// --- Waterfall chart data ---
	// Aggregate canonical Form-106 kind names ("payroll_withholding",
	// "national_insurance") and accept legacy ("income_tax", "bituach_leumi")
	// for backward compatibility with older extractions.
	const incomeTaxMinor =
		(sumByKind.get('payroll_withholding') ?? 0n) + (sumByKind.get('income_tax') ?? 0n)
	const bituachLeumiMinor =
		(sumByKind.get('national_insurance') ?? 0n) + (sumByKind.get('bituach_leumi') ?? 0n)
	const healthTaxMinor = sumByKind.get('health_tax') ?? 0n

	const waterfallData: TaxWaterfallInput = {
		grossIncome: Number(grossIncome) / 100,
		incomeTax: Number(incomeTaxMinor) / 100,
		bituachLeumi: Number(bituachLeumiMinor) / 100,
		healthTax: Number(healthTaxMinor) / 100,
		netIncome: Number(netIncome) / 100,
	}

	// --- Tax bracket chart data ---
	const brackets = ilJurisdictionPack.taxBrackets
	const maxDisplayCeiling = 100_000_000n // 1M ILS in agorot
	const bracketChartData: TaxBracketDatum[] = brackets.map((b) => {
		const to = b.toMinor ?? maxDisplayCeiling
		return {
			label: `${b.ratePct}%`,
			fromMinor: Number(b.fromMinor),
			toMinor: b.toMinor ? Number(b.toMinor) : null,
			ratePct: b.ratePct,
			width: Number(to - b.fromMinor),
		}
	})

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between gap-4">
				<h2 className="text-2xl font-bold">{t('title')}</h2>
				{years.length > 0 && selectedYear != null && (
					<TaxYearSelector years={years} selected={selectedYear} />
				)}
			</div>

			{!hasData ? (
				<EmptyState icon={Receipt} title={t('empty')} description={t('emptyDescription')} />
			) : (
				<>
					{/* KPI cards */}
					<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
						<KpiCard
							label={t('grossIncome')}
							value={
								grossIncome > 0n ? (
									<MoneyAmount value={moneyMinor(grossIncome, currency)} size="lg" />
								) : (
									'--'
								)
							}
							confidence={grossIncome > 0n ? 'confirmed' : 'missing'}
						/>
						<KpiCard
							label={t('totalTaxWithheld')}
							value={<MoneyAmount value={moneyMinor(totalWithheld, currency)} size="lg" />}
							icon={Receipt}
							confidence={totalWithheld > 0n ? 'confirmed' : 'missing'}
						/>
						<KpiCard
							label={t('incomeTax')}
							value={<MoneyAmount value={moneyMinor(incomeTaxMinor, currency)} size="lg" />}
							confidence={incomeTaxMinor > 0n ? 'confirmed' : 'missing'}
						/>
						<KpiCard
							label={t('bituachLeumi')}
							value={<MoneyAmount value={moneyMinor(bituachLeumiMinor, currency)} size="lg" />}
							confidence={bituachLeumiMinor > 0n ? 'confirmed' : 'missing'}
						/>
					</div>

					{/* Charts */}
					<div className="grid gap-6 lg:grid-cols-2">
						<Card>
							<CardHeader>
								<CardTitle>{t('waterfallTitle')}</CardTitle>
								<CardDescription>{t('waterfallDesc')}</CardDescription>
							</CardHeader>
							<CardContent>
								<TaxWaterfallChart data={waterfallData} />
							</CardContent>
						</Card>

						<Card>
							<CardHeader>
								<CardTitle>{t('bracketTitle')}</CardTitle>
								<CardDescription>{t('bracketDesc')}</CardDescription>
							</CardHeader>
							<CardContent>
								<TaxBracketChart
									brackets={bracketChartData}
									userIncomeMinor={Number(grossIncome)}
									currency={currency}
								/>
							</CardContent>
						</Card>
					</div>

					{/* Additional KPI row */}
					<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
						<KpiCard
							label={t('netIncome')}
							value={
								grossIncome > 0n ? (
									<MoneyAmount value={moneyMinor(netIncome, currency)} size="lg" />
								) : (
									'--'
								)
							}
							confidence={grossIncome > 0n ? 'confirmed' : 'missing'}
						/>
						<KpiCard
							label={t('effectiveTaxRate')}
							value={
								grossIncome > 0n
									? `${(Number((totalWithheld * 10000n) / grossIncome) / 100).toFixed(1)}%`
									: '--'
							}
							confidence={grossIncome > 0n ? 'confirmed' : 'missing'}
						/>
					</div>
				</>
			)}
		</div>
	)
}

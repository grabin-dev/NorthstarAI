import { AlertTriangle, FileText, Percent, TrendingUp, Wallet } from 'lucide-react'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import {
	IncomeCompositionChart,
	type IncomeCompositionDatum,
} from '@/components/charts/income-composition-chart'
import { TaxDonutChart, type TaxDonutDatum } from '@/components/charts/tax-donut-chart'
import { KpiCard } from '@/components/ds/kpi-card'
import { MoneyAmount } from '@/components/ds/money-amount'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getClerkUserId } from '@/lib/server/auth'
import { readFmvFromEnv, readFxFromEnv } from '@/lib/shared/clients/market-config'
import { getContainer } from '@/lib/shared/container'
import { localeToReportingCurrency } from '@/lib/shared/types/locale-currency'
import { type Currency, CurrencySchema, moneyMinor } from '@/lib/shared/types/money'

const SALARY_KINDS = new Set(['salary', 'bonus', 'rsu_vest_income', 'other'])

/** Expected forms for the missing-forms alert. */
const EXPECTED_FORMS: Record<string, string[]> = {
	IL: ['form_106', 'schwab_holdings', 'trustee_statement'],
}

export default async function OverviewPage() {
	const t = await getTranslations('overview')
	const tDocs = await getTranslations('documents')

	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) redirect('/sign-in')
	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) redirect('/sign-in')

	const reportingCurrency: Currency = localeToReportingCurrency(user.locale)
	const [docs, allIncomes, allTaxEvents, vestedHoldings] = await Promise.all([
		container.docRepo.findByUserId(user.id, { limit: 1000 }),
		container.financeService.getAllIncomeEvents(user.id),
		container.financeService.getAllTaxEvents(user.id),
		container.equityRepo.listVestedHoldings(user.id),
	])

	const liquidity = container.liquidityCalculator.compute({
		reportingCurrency,
		cashPositions: [],
		equityHoldings: vestedHoldings.map((h) => ({
			grantId: h.grantId,
			instrument: h.instrument,
			instrumentCurrency: 'USD',
			sharesVested: h.sharesVested,
		})),
		fmvByInstrument: readFmvFromEnv(),
		fxRates: readFxFromEnv(),
	})

	// --- Income composition chart data ---
	const incomeByYear = new Map<
		number,
		{ salary: number; bonus: number; equity: number; other: number }
	>()
	for (const ev of allIncomes) {
		const year = Number(ev.eventDate.slice(0, 4))
		if (!Number.isFinite(year)) continue
		const entry = incomeByYear.get(year) ?? { salary: 0, bonus: 0, equity: 0, other: 0 }
		const amount = Number(ev.amountMinor) / 100
		switch (ev.kind) {
			case 'salary':
				entry.salary += amount
				break
			case 'bonus':
				entry.bonus += amount
				break
			case 'rsu_vest_income':
				entry.equity += amount
				break
			default:
				entry.other += amount
				break
		}
		incomeByYear.set(year, entry)
	}
	const incomeChartData: IncomeCompositionDatum[] = [...incomeByYear.entries()]
		.sort(([a], [b]) => a - b)
		.map(([year, vals]) => ({ year, ...vals }))

	// --- Tax donut chart data ---
	const yearsWithData = [...new Set(allIncomes.map((e) => Number(e.eventDate.slice(0, 4))))]
		.filter((y) => Number.isFinite(y))
		.sort((a, b) => b - a)
	const latestYear = yearsWithData[0]

	const latestYearTaxEvents = latestYear
		? allTaxEvents.filter((e) => (e.taxYear ?? Number(e.eventDate.slice(0, 4))) === latestYear)
		: []

	let incomeTaxTotal = 0
	let bituachLeumiTotal = 0
	let healthTaxTotal = 0
	for (const ev of latestYearTaxEvents) {
		const amount = Number(ev.amountMinor) / 100
		switch (ev.kind) {
			// Canonical kind names come from the Form 106 definition; keep both
			// the new ("payroll_withholding") and legacy ("income_tax") names
			// here so historical events continue to aggregate correctly.
			case 'payroll_withholding':
			case 'income_tax':
				incomeTaxTotal += amount
				break
			case 'national_insurance':
			case 'bituach_leumi':
				bituachLeumiTotal += amount
				break
			case 'health_tax':
				healthTaxTotal += amount
				break
		}
	}
	const taxDonutData: TaxDonutDatum[] = [
		{ name: t('incomeTax'), value: incomeTaxTotal, labelKey: 'income_tax' },
		{ name: t('bituachLeumi'), value: bituachLeumiTotal, labelKey: 'bituach_leumi' },
		{ name: t('healthTax'), value: healthTaxTotal, labelKey: 'health_tax' },
	]

	// --- KPI row calculations ---
	const latestIncomes = latestYear
		? allIncomes.filter((e) => e.eventDate.startsWith(String(latestYear)))
		: []

	const grossTotal = latestIncomes.reduce((sum, e) => sum + e.amountMinor, 0n)
	const rawCurrency = latestIncomes.find((e) => SALARY_KINDS.has(e.kind))?.currency ?? 'ILS'
	const currency: Currency = CurrencySchema.safeParse(rawCurrency).data ?? 'ILS'

	const totalTaxBigint = latestYearTaxEvents.reduce((sum, e) => sum + e.amountMinor, 0n)
	const netIncome = grossTotal - totalTaxBigint
	const effectiveTaxRate =
		grossTotal > 0n ? Number((totalTaxBigint * 10000n) / grossTotal) / 100 : 0

	// --- Missing forms check ---
	const jurisdiction = user.jurisdiction ?? 'IL'
	const expected = EXPECTED_FORMS[jurisdiction] ?? []
	const latestYearAllEvents = latestYear
		? await container.financeService.getAllEventsByYear(user.id, latestYear)
		: []
	const existingSchemaKeys = new Set(latestYearAllEvents.map((e) => e.schemaKey))
	const missingForms = expected.filter((key) => !existingSchemaKeys.has(key))

	const yearLabel = latestYear ? ` (${latestYear})` : ''

	return (
		<div className="space-y-6">
			<h2 className="text-2xl font-bold">{t('title')}</h2>

			{/* Missing forms alert */}
			{missingForms.length > 0 && latestYear && (
				<div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
					<AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-500" />
					<div>
						<p className="font-medium text-amber-600 dark:text-amber-400">
							{t('missingFormsTitle', { year: latestYear })}
						</p>
						<p className="mt-1 text-sm text-muted-foreground">
							{t('missingFormsBody', {
								forms: missingForms.map((key) => tDocs(key as 'form_106')).join(', '),
							})}
						</p>
					</div>
				</div>
			)}

			{/* KPI row */}
			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<KpiCard
					label={`${t('grossIncome')}${yearLabel}`}
					value={
						grossTotal > 0n ? (
							<MoneyAmount value={moneyMinor(grossTotal, currency)} size="lg" />
						) : (
							'--'
						)
					}
					icon={TrendingUp}
					confidence={grossTotal > 0n ? 'confirmed' : 'missing'}
				/>
				<KpiCard
					label={`${t('totalTaxWithheld')}${yearLabel}`}
					value={
						totalTaxBigint > 0n ? (
							<MoneyAmount value={moneyMinor(totalTaxBigint, currency)} size="lg" />
						) : (
							'--'
						)
					}
					icon={Wallet}
					confidence={totalTaxBigint > 0n ? 'confirmed' : 'missing'}
				/>
				<KpiCard
					label={`${t('netIncome')}${yearLabel}`}
					value={
						grossTotal > 0n ? (
							<MoneyAmount value={moneyMinor(netIncome, currency)} size="lg" />
						) : (
							'--'
						)
					}
					icon={TrendingUp}
					confidence={grossTotal > 0n ? 'confirmed' : 'missing'}
				/>
				<KpiCard
					label={`${t('effectiveTaxRate')}${yearLabel}`}
					value={grossTotal > 0n ? `${effectiveTaxRate.toFixed(1)}%` : '--'}
					icon={Percent}
					confidence={grossTotal > 0n ? 'confirmed' : 'missing'}
				/>
			</div>

			{/* Charts row */}
			<div className="grid gap-6 lg:grid-cols-2">
				<Card>
					<CardHeader>
						<CardTitle>{t('incomeCompositionTitle')}</CardTitle>
						<CardDescription>{t('incomeCompositionDesc')}</CardDescription>
					</CardHeader>
					<CardContent>
						<IncomeCompositionChart data={incomeChartData} />
					</CardContent>
				</Card>

				<Card>
					<CardHeader>
						<CardTitle>
							{t('taxBreakdownTitle')}
							{latestYear ? ` (${latestYear})` : ''}
						</CardTitle>
						<CardDescription>{t('taxBreakdownDesc')}</CardDescription>
					</CardHeader>
					<CardContent>
						<TaxDonutChart data={taxDonutData} />
					</CardContent>
				</Card>
			</div>

			{/* Equity + docs summary */}
			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				<KpiCard
					label={t('equityLiquidity')}
					value={
						liquidity.equity.total.amountMinor > 0n ? (
							<MoneyAmount value={liquidity.equity.total} size="lg" />
						) : (
							'--'
						)
					}
					icon={Wallet}
					confidence={liquidity.equity.total.amountMinor > 0n ? liquidity.confidence : 'missing'}
				/>
				<KpiCard label={t('docsCount')} value={String(docs.length)} icon={FileText} />
				<KpiCard
					label={t('alertsCount')}
					value={String(missingForms.length)}
					icon={AlertTriangle}
				/>
			</div>

			{docs.length === 0 && (
				<Card>
					<CardHeader>
						<CardTitle>{t('getStartedTitle')}</CardTitle>
						<CardDescription>{t('getStartedSubtitle')}</CardDescription>
					</CardHeader>
					<CardContent>
						<p className="text-sm text-muted-foreground">{t('getStartedBody')}</p>
					</CardContent>
				</Card>
			)}
		</div>
	)
}

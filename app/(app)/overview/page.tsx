import { AlertTriangle, FileText, TrendingUp, Wallet } from 'lucide-react'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { KpiCard } from '@/components/ds/kpi-card'
import { MoneyAmount } from '@/components/ds/money-amount'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'
import { type Currency, CurrencySchema, moneyMinor } from '@/lib/shared/types/money'

const SALARY_KINDS = new Set(['salary', 'bonus', 'rsu_vest_income', 'other'])

export default async function OverviewPage() {
	const t = await getTranslations('overview')

	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) redirect('/sign-in')
	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) redirect('/sign-in')

	const [docs, allIncomes] = await Promise.all([
		container.docRepo.findByUserId(user.id, { limit: 1000 }),
		container.financeService.queryIncomeEvents(user.id),
	])

	// Find the most recent year that has any income event, then sum salary-like
	// kinds for it. Honest fallback when current-year data isn't available yet.
	const yearsWithData = [...new Set(allIncomes.map((e) => Number(e.eventDate.slice(0, 4))))]
		.filter((y) => Number.isFinite(y))
		.sort((a, b) => b - a)
	const latestYear = yearsWithData[0]
	const incomes = latestYear
		? allIncomes.filter((e) => e.eventDate.startsWith(String(latestYear)))
		: []

	const salaryTotal = incomes
		.filter((e) => SALARY_KINDS.has(e.kind))
		.reduce((sum, e) => sum + e.amountMinor, 0n)
	const rawCurrency = incomes.find((e) => SALARY_KINDS.has(e.kind))?.currency ?? 'ILS'
	const currency: Currency = CurrencySchema.safeParse(rawCurrency).data ?? 'ILS'
	const salaryLabel = latestYear ? `${t('thisYearSalary')} (${latestYear})` : t('thisYearSalary')

	return (
		<div className="space-y-6">
			<h2 className="text-2xl font-bold">{t('docsCount')}</h2>

			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<KpiCard label={t('netLiquid')} value="—" icon={Wallet} confidence="missing" />
				<KpiCard label={t('netWorth')} value="—" icon={TrendingUp} confidence="missing" />
				<KpiCard
					label={salaryLabel}
					value={
						salaryTotal > 0n ? (
							<MoneyAmount value={moneyMinor(salaryTotal, currency)} size="lg" />
						) : (
							'—'
						)
					}
					icon={TrendingUp}
					confidence={salaryTotal > 0n ? 'partial' : 'missing'}
				/>
				<KpiCard label={t('docsCount')} value={String(docs.length)} icon={FileText} />
				<KpiCard label={t('alertsCount')} value="0" icon={AlertTriangle} />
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

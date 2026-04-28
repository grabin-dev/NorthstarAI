import { ArrowRight, CalendarDays, Clock, Landmark, Shield } from 'lucide-react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { VestTimelineChart, type VestTimelineDatum } from '@/components/charts/vest-timeline-chart'
import { KpiCard } from '@/components/ds/kpi-card'
import { MoneyAmount } from '@/components/ds/money-amount'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getClerkUserId } from '@/lib/server/auth'
import { readFmvFromEnv } from '@/lib/shared/clients/market-config'
import { getContainer } from '@/lib/shared/container'
import { moneyMinor } from '@/lib/shared/types/money'

/** Format share count stored as bigint x 10 000 into a human-readable string. */
function fmtShares(raw: bigint): string {
	const whole = raw / 10000n
	const frac = raw % 10000n
	if (frac === 0n) return whole.toLocaleString()
	const fracStr = frac.toString().padStart(4, '0').replace(/0+$/, '')
	return `${whole.toLocaleString()}.${fracStr}`
}

/** Section 102 lockup period is 24 months from grant for capital gains track. */
const LOCKUP_MONTHS_CG = 24
const LOCKUP_MONTHS_ORDINARY = 24

export default async function EquityGrantDetailPage({
	params,
}: {
	params: Promise<{ grantId: string }>
}) {
	const { grantId } = await params
	const t = await getTranslations('equityDetail')

	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) redirect('/sign-in')

	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) redirect('/sign-in')

	const grant = await container.equityRepo.findGrantById(user.id, grantId)
	if (!grant) notFound()

	const vestingEvents = await container.equityRepo.listVestingEvents(grantId)

	// Build vest timeline data
	const totalSharesNum = Number(grant.sharesTotal) / 10_000
	let cumulativeVested = 0
	const vestTimelineData: VestTimelineDatum[] = vestingEvents.map((ev) => {
		const vestedInEvent = Number(ev.sharesVested) / 10_000
		cumulativeVested += vestedInEvent
		return {
			date: ev.eventDate,
			vested: cumulativeVested,
			unvested: Math.max(0, totalSharesNum - cumulativeVested),
		}
	})

	// Section 102 lockup calculation: prefer the explicit trustee_release_date from the
	// trustee statement if present; otherwise fall back to grant_date + 24 months.
	const is102Track = grant.taxTrack === '102_cg' || grant.taxTrack === '102_ordinary'
	let lockupEndDate: Date | null = null
	let lockupDaysRemaining: number | null = null
	if (is102Track) {
		if (grant.trusteeReleaseDate) {
			lockupEndDate = new Date(grant.trusteeReleaseDate)
		} else {
			const grantDate = new Date(grant.grantedAt)
			const lockupMonths = grant.taxTrack === '102_cg' ? LOCKUP_MONTHS_CG : LOCKUP_MONTHS_ORDINARY
			lockupEndDate = new Date(grantDate)
			lockupEndDate.setMonth(lockupEndDate.getMonth() + lockupMonths)
		}
		const now = new Date()
		lockupDaysRemaining = Math.max(
			0,
			Math.ceil((lockupEndDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)),
		)
	}

	// Market value calculation
	const fmvMap = readFmvFromEnv()
	const quote = fmvMap[grant.instrument]
	const vestedSharesNum = Number(grant.sharesVested) / 10_000
	const marketValue = quote
		? {
				currency: quote.instrumentCurrency,
				amountMinor: BigInt(Math.round(vestedSharesNum * Number(quote.priceMinor))),
			}
		: null

	const unvested = grant.sharesTotal - grant.sharesVested
	const unvestedSafe = unvested < 0n ? 0n : unvested

	return (
		<div className="space-y-6">
			{/* Back link */}
			<Link
				href="/equity"
				className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
			>
				<ArrowRight className="size-4 rotate-180" />
				{t('backToEquity')}
			</Link>

			<h2 className="text-2xl font-bold">
				{t('title', { grantId: grant.grantIdExternal ?? grantId.slice(0, 8) })}
			</h2>

			{/* Grant details KPIs */}
			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<KpiCard label={t('instrument')} value={grant.instrument} icon={Landmark} />
				<KpiCard label={t('taxTrack')} value={grant.taxTrack} icon={Shield} />
				<KpiCard label={t('totalShares')} value={fmtShares(grant.sharesTotal)} />
				<KpiCard label={t('grantDate')} value={grant.grantedAt} icon={CalendarDays} />
			</div>

			{/* Vesting summary */}
			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				<KpiCard
					label={t('vestedShares')}
					value={fmtShares(grant.sharesVested)}
					confidence={grant.sharesVested > 0n ? 'confirmed' : 'missing'}
				/>
				<KpiCard
					label={t('unvestedShares')}
					value={fmtShares(unvestedSafe)}
					confidence={unvestedSafe > 0n ? 'partial' : 'confirmed'}
				/>
				{marketValue && (
					<KpiCard
						label={t('marketValue')}
						value={
							<MoneyAmount
								value={moneyMinor(marketValue.amountMinor, marketValue.currency)}
								size="lg"
							/>
						}
						confidence="estimated"
					/>
				)}
			</div>

			{/* Section 102 lockup info */}
			{is102Track && lockupEndDate && lockupDaysRemaining !== null && (
				<Card className={lockupDaysRemaining > 0 ? 'border-amber-500/30' : 'border-emerald-500/30'}>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<Clock className="size-5" />
							{t('lockupTitle')}
						</CardTitle>
						<CardDescription>
							{grant.taxTrack === '102_cg' ? t('lockup102CG') : t('lockup102Ordinary')}
						</CardDescription>
					</CardHeader>
					<CardContent>
						<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
							<div>
								<span className="text-sm text-muted-foreground">{t('lockupEndDate')}: </span>
								<span className="font-medium tabular-nums" dir="ltr">
									{lockupEndDate.toISOString().slice(0, 10)}
								</span>
							</div>
							{lockupDaysRemaining > 0 ? (
								<div className="text-amber-600 dark:text-amber-400">
									<span className="text-sm">{t('lockupDaysRemaining')}: </span>
									<span className="font-bold tabular-nums">{lockupDaysRemaining}</span>
								</div>
							) : (
								<div className="font-medium text-emerald-600 dark:text-emerald-400">
									{t('lockupComplete')}
								</div>
							)}
						</div>
					</CardContent>
				</Card>
			)}

			{/* Vest timeline chart */}
			<Card>
				<CardHeader>
					<CardTitle>{t('vestTimelineTitle')}</CardTitle>
					<CardDescription>{t('vestTimelineDesc')}</CardDescription>
				</CardHeader>
				<CardContent>
					<VestTimelineChart data={vestTimelineData} />
				</CardContent>
			</Card>
		</div>
	)
}

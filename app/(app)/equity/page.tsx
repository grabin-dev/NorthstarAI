import { Landmark } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { EmptyState } from '@/components/ds/empty-state'
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from '@/components/ui/card'
import { getClerkUserId } from '@/lib/server/auth'
import { readFmvFromEnv, readFxFromEnv } from '@/lib/shared/clients/market-config'
import { getContainer } from '@/lib/shared/container'

import { HoldingsBarChart, type HoldingsDatum } from '@/components/charts/holdings-bar-chart'

/** Format share count stored as bigint x 10 000 into a human-readable string. */
function fmtShares(raw: bigint): string {
	const whole = raw / 10000n
	const frac = raw % 10000n
	if (frac === 0n) return whole.toLocaleString()
	const fracStr = frac.toString().padStart(4, '0').replace(/0+$/, '')
	return `${whole.toLocaleString()}.${fracStr}`
}

export default async function EquityPage() {
	const t = await getTranslations('equity')

	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) redirect('/sign-in')

	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) redirect('/sign-in')

	const [grants, vestedHoldings] = await Promise.all([
		container.equityRepo.listGrants(user.id),
		container.equityRepo.listVestedHoldings(user.id),
	])

	// Compute holdings concentration chart
	const fmvMap = readFmvFromEnv()
	const holdingsBySymbol = new Map<string, number>()
	let totalPortfolioValue = 0

	for (const h of vestedHoldings) {
		const quote = fmvMap[h.instrument]
		if (!quote) continue
		const shares = Number(h.sharesVested) / 10_000
		const value = shares * (Number(quote.priceMinor) / 100)
		const current = holdingsBySymbol.get(h.instrument) ?? 0
		holdingsBySymbol.set(h.instrument, current + value)
		totalPortfolioValue += value
	}

	const holdingsChartData: HoldingsDatum[] = totalPortfolioValue > 0
		? [...holdingsBySymbol.entries()]
				.sort(([, a], [, b]) => b - a)
				.map(([symbol, value]) => ({
					symbol,
					pct: (value / totalPortfolioValue) * 100,
					valueMajor: value,
				}))
		: []

	return (
		<div className="space-y-6">
			<h2 className="text-2xl font-bold">{t('title')}</h2>

			{grants.length === 0 ? (
				<EmptyState
					icon={Landmark}
					title={t('empty')}
					description={t('emptyDescription')}
				/>
			) : (
				<>
					{/* Holdings concentration chart */}
					{holdingsChartData.length > 0 && (
						<Card>
							<CardHeader>
								<CardTitle>{t('concentrationTitle')}</CardTitle>
								<CardDescription>{t('concentrationDesc')}</CardDescription>
							</CardHeader>
							<CardContent>
								<HoldingsBarChart data={holdingsChartData} />
							</CardContent>
						</Card>
					)}

					{/* Grants table with clickable rows */}
					<Card>
						<CardHeader>
							<CardTitle>{t('grantsTable')}</CardTitle>
						</CardHeader>
						<CardContent className="overflow-x-auto">
							<table className="w-full text-sm">
								<thead>
									<tr className="border-b text-start text-muted-foreground">
										<th className="px-3 py-2 text-start font-medium">{t('colGrantId')}</th>
										<th className="px-3 py-2 text-start font-medium">{t('colInstrument')}</th>
										<th className="px-3 py-2 text-start font-medium">{t('colSharesTotal')}</th>
										<th className="px-3 py-2 text-start font-medium">{t('colTaxTrack')}</th>
										<th className="px-3 py-2 text-start font-medium">{t('colVested')}</th>
										<th className="px-3 py-2 text-start font-medium">{t('colUnvested')}</th>
									</tr>
								</thead>
								<tbody>
									{grants.map((g) => {
										const unvested = g.sharesTotal - g.sharesVested
										return (
											<tr
												key={g.id}
												className="border-b last:border-b-0 transition-colors hover:bg-accent/50"
											>
												<td className="px-3 py-2 tabular-nums" dir="ltr">
													<Link
														href={`/equity/${g.id}`}
														className="text-primary underline-offset-4 hover:underline"
													>
														{g.grantIdExternal ?? g.id.slice(0, 8)}
													</Link>
												</td>
												<td className="px-3 py-2">
													<Link href={`/equity/${g.id}`} className="block">
														{g.instrument}
													</Link>
												</td>
												<td className="px-3 py-2 tabular-nums" dir="ltr">
													<Link href={`/equity/${g.id}`} className="block">
														{fmtShares(g.sharesTotal)}
													</Link>
												</td>
												<td className="px-3 py-2">
													<Link href={`/equity/${g.id}`} className="block">
														{g.taxTrack}
													</Link>
												</td>
												<td className="px-3 py-2 tabular-nums" dir="ltr">
													<Link href={`/equity/${g.id}`} className="block">
														{fmtShares(g.sharesVested)}
													</Link>
												</td>
												<td className="px-3 py-2 tabular-nums" dir="ltr">
													<Link href={`/equity/${g.id}`} className="block">
														{fmtShares(unvested < 0n ? 0n : unvested)}
													</Link>
												</td>
											</tr>
										)
									})}
								</tbody>
							</table>
						</CardContent>
					</Card>
				</>
			)}
		</div>
	)
}

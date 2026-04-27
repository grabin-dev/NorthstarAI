import { Landmark } from 'lucide-react'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { EmptyState } from '@/components/ds/empty-state'
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from '@/components/ui/card'
import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'

/** Format share count stored as bigint x 10 000 into a human-readable string. */
function fmtShares(raw: bigint): string {
	const whole = raw / 10000n
	const frac = raw % 10000n
	if (frac === 0n) return whole.toLocaleString()
	// show up to 4 decimals, trim trailing zeros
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

	const grants = await container.equityRepo.listGrants(user.id)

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
										<tr key={g.id} className="border-b last:border-b-0">
											<td className="px-3 py-2 tabular-nums" dir="ltr">
												{g.grantIdExternal ?? g.id.slice(0, 8)}
											</td>
											<td className="px-3 py-2">{g.instrument}</td>
											<td className="px-3 py-2 tabular-nums" dir="ltr">
												{fmtShares(g.sharesTotal)}
											</td>
											<td className="px-3 py-2">{g.taxTrack}</td>
											<td className="px-3 py-2 tabular-nums" dir="ltr">
												{fmtShares(g.sharesVested)}
											</td>
											<td className="px-3 py-2 tabular-nums" dir="ltr">
												{fmtShares(unvested < 0n ? 0n : unvested)}
											</td>
										</tr>
									)
								})}
							</tbody>
						</table>
					</CardContent>
				</Card>
			)}
		</div>
	)
}

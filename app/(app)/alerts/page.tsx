import { Bell } from 'lucide-react'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { EmptyState } from '@/components/ds/empty-state'
import { Badge } from '@/components/ui/badge'
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from '@/components/ui/card'
import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'

import { AlertList } from './alert-list'
import { AlertPreferences } from './alert-preferences'

export default async function AlertsPage() {
	const t = await getTranslations('alerts')

	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) redirect('/sign-in')

	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) redirect('/sign-in')

	const [backlogItems, alerts, unreadCount] = await Promise.all([
		container.extractionBacklogRepo.listByUserId(user.id),
		container.alertService.listAlerts(user.id),
		container.alertService.countUnread(user.id),
	])

	// Serialize alerts for client component (Dates -> ISO strings)
	const serializedAlerts = alerts.map((a) => ({
		...a,
		createdAt: a.createdAt.toISOString(),
		deliveredAt: a.deliveredAt?.toISOString() ?? null,
		dismissedAt: a.dismissedAt?.toISOString() ?? null,
	}))

	const hasAlerts = alerts.some((a) => !a.dismissedAt)
	const hasBacklog = backlogItems.length > 0

	return (
		<div className="space-y-6">
			<div className="flex items-center gap-3">
				<h2 className="text-2xl font-bold">{t('title')}</h2>
				{unreadCount > 0 && (
					<Badge variant="destructive">
						{t('unreadCount', { count: unreadCount })}
					</Badge>
				)}
			</div>

			{/* Smart alerts grouped by severity */}
			<AlertList alerts={serializedAlerts} locale={user.locale} />

			{/* Extraction backlog (existing feature) */}
			{hasBacklog && (
				<Card>
					<CardHeader>
						<CardTitle>{t('backlogTitle')}</CardTitle>
					</CardHeader>
					<CardContent>
						<ul className="divide-y">
							{backlogItems.map((item) => (
								<li key={item.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
									<span className="text-sm font-medium">
										{t('backlogItem', { docId: item.documentId.slice(0, 8) })}
									</span>
									<span className="text-xs text-muted-foreground">
										{item.createdAt.toLocaleDateString()}
									</span>
								</li>
							))}
						</ul>
					</CardContent>
				</Card>
			)}

			{/* Alert preferences */}
			<AlertPreferences
				preferences={
					(user.onboardingState?.alertPreferences as any) ?? null
				}
				locale={user.locale}
			/>

			{/* Empty state when nothing at all */}
			{!hasAlerts && !hasBacklog && (
				<EmptyState
					icon={Bell}
					title={t('empty')}
					description={t('emptyDescription')}
				/>
			)}
		</div>
	)
}

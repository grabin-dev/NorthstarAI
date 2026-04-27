import { Bell } from 'lucide-react'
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

export default async function AlertsPage() {
	const t = await getTranslations('alerts')

	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) redirect('/sign-in')

	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) redirect('/sign-in')

	const backlogItems = await container.extractionBacklogRepo.listByUserId(user.id)

	return (
		<div className="space-y-6">
			<h2 className="text-2xl font-bold">{t('title')}</h2>

			{backlogItems.length > 0 && (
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

			{backlogItems.length === 0 && (
				<EmptyState
					icon={Bell}
					title={t('empty')}
					description={t('emptyDescription')}
				/>
			)}
		</div>
	)
}

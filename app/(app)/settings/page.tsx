import { Settings2 } from 'lucide-react'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from '@/components/ui/card'
import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'

export default async function SettingsPage() {
	const t = await getTranslations('settings')

	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) redirect('/sign-in')

	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) redirect('/sign-in')

	const rows: { label: string; value: string }[] = [
		{ label: t('email'), value: user.email },
		{ label: t('locale'), value: user.locale },
		{ label: t('jurisdiction'), value: user.jurisdiction },
		{ label: t('role'), value: user.role },
	]

	return (
		<div className="space-y-6">
			<div className="flex items-center gap-3">
				<Settings2 className="size-6 text-muted-foreground" />
				<h2 className="text-2xl font-bold">{t('title')}</h2>
			</div>

			<Card>
				<CardHeader>
					<CardTitle>{t('profileTitle')}</CardTitle>
					<CardDescription>{t('profileDescription')}</CardDescription>
				</CardHeader>
				<CardContent>
					<dl className="grid gap-4 sm:grid-cols-2">
						{rows.map(({ label, value }) => (
							<div key={label} className="flex flex-col gap-1">
								<dt className="text-sm text-muted-foreground">{label}</dt>
								<dd className="text-sm font-medium" dir="ltr">
									{value}
								</dd>
							</div>
						))}
					</dl>
				</CardContent>
			</Card>

			<p className="text-sm text-muted-foreground">{t('readOnly')}</p>
		</div>
	)
}

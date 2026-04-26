import { useTranslations } from 'next-intl'

export default function OverviewPage() {
	const t = useTranslations('nav')

	return (
		<div className="space-y-4">
			<h2 className="text-2xl font-bold">{t('overview')}</h2>
			<div className="rounded-xl border bg-card p-6 text-card-foreground shadow-sm">
				<p className="text-muted-foreground">
					Phase 0 Complete — dashboards will be built in Phase 1+
				</p>
			</div>
		</div>
	)
}

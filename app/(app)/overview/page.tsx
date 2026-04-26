import { AlertTriangle, FileText, TrendingUp, Wallet } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { KpiCard } from '@/components/ds/kpi-card'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function OverviewPage() {
	const t = useTranslations('nav')

	return (
		<div className="space-y-6">
			<h2 className="text-2xl font-bold">{t('overview')}</h2>

			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<KpiCard label="נזילות נטו" value="—" icon={Wallet} confidence="missing" />
				<KpiCard label="שווי נקי" value="—" icon={TrendingUp} confidence="missing" />
				<KpiCard label="מסמכים" value="0" icon={FileText} />
				<KpiCard label="התראות" value="0" icon={AlertTriangle} />
			</div>

			<Card>
				<CardHeader>
					<CardTitle>בואו נתחיל</CardTitle>
					<CardDescription>העלו טופס 106 מהמעסיק כדי שנוכל לחשב את תמונת המס שלכם</CardDescription>
				</CardHeader>
				<CardContent>
					<p className="text-sm text-muted-foreground">
						לאחר העלאת המסמך, המערכת תחלץ את הנתונים באופן אוטומטי ותציג את סקירת המצב הפיננסי שלכם.
					</p>
				</CardContent>
			</Card>
		</div>
	)
}

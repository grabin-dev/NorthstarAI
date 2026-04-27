'use client'

import { useTranslations } from 'next-intl'
import { useCallback, useState, useTransition } from 'react'

import { Button } from '@/components/ui/button'
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from '@/components/ui/card'

type AlertKind = 'missing_document' | 'upcoming_deadline' | 'document_available' | 'tax_filing_reminder'
type NotificationChannel = 'in_app' | 'email' | 'telegram'

type AlertPrefs = {
	enabledKinds: AlertKind[]
	channels: NotificationChannel[]
}

const ALL_KINDS: AlertKind[] = [
	'missing_document',
	'upcoming_deadline',
	'document_available',
	'tax_filing_reminder',
]

const ALL_CHANNELS: NotificationChannel[] = ['in_app', 'email', 'telegram']

const DEFAULT_PREFS: AlertPrefs = {
	enabledKinds: ALL_KINDS,
	channels: ['in_app'],
}

async function savePreferences(prefs: AlertPrefs) {
	await fetch('/api/alerts/preferences', {
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(prefs),
	})
}

export function AlertPreferences({
	preferences,
	locale,
}: {
	preferences: AlertPrefs | null
	locale: string
}) {
	const t = useTranslations('alerts')
	const [prefs, setPrefs] = useState<AlertPrefs>(preferences ?? DEFAULT_PREFS)
	const [isPending, startTransition] = useTransition()
	const [saved, setSaved] = useState(false)

	const toggleKind = useCallback((kind: AlertKind) => {
		setPrefs((prev) => {
			const has = prev.enabledKinds.includes(kind)
			return {
				...prev,
				enabledKinds: has
					? prev.enabledKinds.filter((k) => k !== kind)
					: [...prev.enabledKinds, kind],
			}
		})
		setSaved(false)
	}, [])

	const toggleChannel = useCallback((channel: NotificationChannel) => {
		setPrefs((prev) => {
			// in_app cannot be disabled
			if (channel === 'in_app') return prev
			const has = prev.channels.includes(channel)
			return {
				...prev,
				channels: has
					? prev.channels.filter((c) => c !== channel)
					: [...prev.channels, channel],
			}
		})
		setSaved(false)
	}, [])

	const handleSave = useCallback(() => {
		startTransition(async () => {
			await savePreferences(prefs)
			setSaved(true)
		})
	}, [prefs, startTransition])

	return (
		<Card>
			<CardHeader>
				<CardTitle className="text-base">{t('preferencesTitle')}</CardTitle>
				<p className="text-sm text-muted-foreground">{t('preferencesDescription')}</p>
			</CardHeader>
			<CardContent className="space-y-4">
				{/* Alert types toggles */}
				<div>
					<p className="mb-2 text-sm font-medium">{t('enabledKindsLabel')}</p>
					<div className="flex flex-wrap gap-2">
						{ALL_KINDS.map((kind) => {
							const active = prefs.enabledKinds.includes(kind)
							return (
								<button
									key={kind}
									type="button"
									onClick={() => toggleKind(kind)}
									className={`rounded-full border px-3 py-1 text-xs transition-colors ${
										active
											? 'border-primary bg-primary/10 text-primary'
											: 'border-muted text-muted-foreground hover:border-foreground/50'
									}`}
								>
									{t(`kind_${kind}` as any)}
								</button>
							)
						})}
					</div>
				</div>

				{/* Channel toggles */}
				<div>
					<p className="mb-2 text-sm font-medium">{t('channelsLabel')}</p>
					<div className="flex flex-wrap gap-2">
						{ALL_CHANNELS.map((channel) => {
							const active = prefs.channels.includes(channel)
							const isInApp = channel === 'in_app'
							return (
								<button
									key={channel}
									type="button"
									onClick={() => toggleChannel(channel)}
									disabled={isInApp}
									className={`rounded-full border px-3 py-1 text-xs transition-colors ${
										active
											? 'border-primary bg-primary/10 text-primary'
											: 'border-muted text-muted-foreground hover:border-foreground/50'
									} ${isInApp ? 'cursor-not-allowed opacity-70' : ''}`}
								>
									{t(`channel_${channel}` as any)}
								</button>
							)
						})}
					</div>
				</div>

				<div className="flex items-center gap-3">
					<Button size="sm" onClick={handleSave} disabled={isPending}>
						{isPending ? '...' : saved ? t('preferencesSaved') : 'Save'}
					</Button>
				</div>
			</CardContent>
		</Card>
	)
}

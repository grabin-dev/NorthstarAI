'use client'

import {
	AlertTriangle,
	Bell,
	Calendar,
	Check,
	ExternalLink,
	FileSearch,
	FileWarning,
	X,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useCallback, useOptimistic, useTransition } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from '@/components/ui/card'

type SuggestedAction = {
	labelEn: string
	labelHe: string
	href: string
	external?: boolean
}

type Alert = {
	id: string
	kind: string
	severity: string
	messageHe: string
	messageEn: string
	suggestedActions: SuggestedAction[]
	createdAt: string
	deliveredAt: string | null
	dismissedAt: string | null
}

const SEVERITY_ORDER = ['urgent', 'upcoming', 'info'] as const

const SEVERITY_CONFIG: Record<
	string,
	{ icon: typeof AlertTriangle; colorClass: string; badgeVariant: 'destructive' | 'default' | 'secondary' }
> = {
	urgent: {
		icon: AlertTriangle,
		colorClass: 'text-destructive',
		badgeVariant: 'destructive',
	},
	upcoming: {
		icon: Calendar,
		colorClass: 'text-amber-600 dark:text-amber-400',
		badgeVariant: 'default',
	},
	info: {
		icon: Bell,
		colorClass: 'text-blue-600 dark:text-blue-400',
		badgeVariant: 'secondary',
	},
}

const KIND_ICONS: Record<string, typeof FileWarning> = {
	missing_document: FileWarning,
	upcoming_deadline: Calendar,
	document_available: FileSearch,
	tax_filing_reminder: AlertTriangle,
}

async function patchAlert(alertId: string, action: 'markRead' | 'dismiss') {
	await fetch('/api/alerts', {
		method: 'PATCH',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ alertId, action }),
	})
}

export function AlertList({
	alerts: initialAlerts,
	locale,
}: {
	alerts: Alert[]
	locale: string
}) {
	const t = useTranslations('alerts')
	const router = useRouter()
	const [isPending, startTransition] = useTransition()
	const isHe = locale.startsWith('he')

	const [alerts, updateAlerts] = useOptimistic(
		initialAlerts,
		(state: Alert[], action: { type: 'markRead' | 'dismiss'; alertId: string }) => {
			return state.map((a) => {
				if (a.id !== action.alertId) return a
				if (action.type === 'markRead') {
					return { ...a, deliveredAt: new Date().toISOString() }
				}
				return { ...a, dismissedAt: new Date().toISOString() }
			})
		},
	)

	const handleAction = useCallback(
		(alertId: string, action: 'markRead' | 'dismiss') => {
			startTransition(async () => {
				updateAlerts({ type: action, alertId })
				await patchAlert(alertId, action)
				router.refresh()
			})
		},
		[router, startTransition, updateAlerts],
	)

	// Filter out dismissed alerts and group by severity
	const activeAlerts = alerts.filter((a) => !a.dismissedAt)
	const grouped = SEVERITY_ORDER.reduce(
		(acc, severity) => {
			acc[severity] = activeAlerts.filter((a) => a.severity === severity)
			return acc
		},
		{} as Record<string, Alert[]>,
	)

	const severityLabel: Record<string, string> = {
		urgent: t('urgentSection'),
		upcoming: t('upcomingSection'),
		info: t('infoSection'),
	}

	if (activeAlerts.length === 0) {
		return null
	}

	return (
		<div className="space-y-6">
			{SEVERITY_ORDER.map((severity) => {
				const items = grouped[severity]
				if (!items || items.length === 0) return null
				const config = SEVERITY_CONFIG[severity]!
				const SeverityIcon = config.icon

				return (
					<Card key={severity}>
						<CardHeader className="pb-3">
							<CardTitle className="flex items-center gap-2 text-base">
								<SeverityIcon className={`h-5 w-5 ${config.colorClass}`} />
								<span>{severityLabel[severity]}</span>
								<Badge variant={config.badgeVariant} className="ms-auto">
									{items.length}
								</Badge>
							</CardTitle>
						</CardHeader>
						<CardContent>
							<ul className="divide-y">
								{items.map((alert) => {
									const KindIcon = KIND_ICONS[alert.kind] ?? Bell
									const message = isHe ? alert.messageHe : alert.messageEn
									const isUnread = !alert.deliveredAt

									return (
										<li
											key={alert.id}
											className={`flex flex-col gap-2 py-3 first:pt-0 last:pb-0 ${
												isUnread ? 'bg-accent/30 -mx-4 px-4 rounded-md' : ''
											}`}
										>
											<div className="flex items-start gap-3">
												<KindIcon className={`mt-0.5 h-4 w-4 shrink-0 ${config.colorClass}`} />
												<div className="flex-1 space-y-1">
													<p className="text-sm font-medium leading-snug">{message}</p>
													<div className="flex items-center gap-2 text-xs text-muted-foreground">
														<Badge variant="outline" className="text-xs">
															{t(`kind_${alert.kind}` as any)}
														</Badge>
														<span>
															{new Date(alert.createdAt).toLocaleDateString(
																isHe ? 'he-IL' : 'en-US',
																{ month: 'short', day: 'numeric' },
															)}
														</span>
														{isUnread && (
															<span className="inline-block h-2 w-2 rounded-full bg-primary" />
														)}
													</div>
												</div>
											</div>
											<div className="flex flex-wrap items-center gap-2 ps-7">
												{alert.suggestedActions.map((action, i) => {
													const label = isHe ? action.labelHe : action.labelEn
													if (action.external) {
														return (
															<Button
																key={i}
																variant="outline"
																size="sm"
																asChild
															>
																<a
																	href={action.href}
																	target="_blank"
																	rel="noopener noreferrer"
																>
																	{label}
																	<ExternalLink className="h-3 w-3" />
																</a>
															</Button>
														)
													}
													return (
														<Button
															key={i}
															variant="outline"
															size="sm"
															asChild
														>
															<Link href={action.href}>{label}</Link>
														</Button>
													)
												})}
												{isUnread && (
													<Button
														variant="ghost"
														size="sm"
														disabled={isPending}
														onClick={() => handleAction(alert.id, 'markRead')}
													>
														<Check className="h-3 w-3" />
														{t('markRead')}
													</Button>
												)}
												<Button
													variant="ghost"
													size="sm"
													disabled={isPending}
													onClick={() => handleAction(alert.id, 'dismiss')}
												>
													<X className="h-3 w-3" />
													{t('dismiss')}
												</Button>
											</div>
										</li>
									)
								})}
							</ul>
						</CardContent>
					</Card>
				)
			})}
		</div>
	)
}

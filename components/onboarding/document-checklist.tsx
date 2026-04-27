'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Check, Clock, AlertTriangle, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { ProgressResult } from '@/lib/contexts/onboarding/types'

type Props = {
	progress: ProgressResult
	locale: string
}

const statusIcons = {
	done: Check,
	pending: Clock,
	overdue: AlertTriangle,
} as const

const statusColors = {
	done: 'text-emerald-500',
	pending: 'text-amber-500',
	overdue: 'text-red-500',
} as const

const priorityVariants = {
	required: 'default' as const,
	recommended: 'secondary' as const,
	optional: 'outline' as const,
}

export function DocumentChecklist({ progress, locale }: Props) {
	const t = useTranslations('onboarding')
	const lang = locale.startsWith('he') ? 'he' : 'en'
	const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set())

	function toggleExpanded(formKey: string) {
		setExpandedItems((prev) => {
			const next = new Set(prev)
			if (next.has(formKey)) {
				next.delete(formKey)
			} else {
				next.add(formKey)
			}
			return next
		})
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle>{t('checklistTitle')}</CardTitle>
				<div className="mt-3 space-y-2">
					<div className="flex items-center justify-between text-sm">
						<span className="text-muted-foreground">
							{t('checklistProgress', {
								completed: progress.completed,
								total: progress.total,
							})}
						</span>
						<span className="font-medium">{progress.percentage}%</span>
					</div>
					<Progress value={progress.percentage} />
				</div>
			</CardHeader>

			<CardContent className="space-y-3">
				{progress.items.map((item) => {
					const StatusIcon = statusIcons[item.status]
					const isExpanded = expandedItems.has(item.formKey)
					const req = item.requirement
					const displayName = req.displayName[lang] ?? req.displayName.en
					const howToGet = req.howToGet[lang] ?? req.howToGet.en

					return (
						<div
							key={item.formKey}
							className={cn(
								'rounded-lg border p-4 transition-colors',
								item.status === 'done' && 'border-emerald-500/30 bg-emerald-500/5',
								item.status === 'overdue' && 'border-red-500/30 bg-red-500/5',
							)}
						>
							{/* Top row: status icon + name + priority badge */}
							<div className="flex items-start gap-3">
								<div className={cn('mt-0.5 shrink-0', statusColors[item.status])}>
									<StatusIcon className="size-5" />
								</div>

								<div className="min-w-0 flex-1">
									<div className="flex items-center gap-2 flex-wrap">
										<span
											className={cn(
												'font-medium',
												item.status === 'done' && 'line-through opacity-70',
											)}
										>
											{displayName}
										</span>
										<Badge variant={priorityVariants[req.priority]}>
											{t(`priority_${req.priority}`)}
										</Badge>
									</div>

									{/* Status label */}
									<p className={cn('mt-1 text-sm', statusColors[item.status])}>
										{t(`status_${item.status}`)}
									</p>
								</div>

								{/* Expand button for how-to-get */}
								{item.status !== 'done' && (
									<Button
										variant="ghost"
										size="icon"
										onClick={() => toggleExpanded(item.formKey)}
										aria-expanded={isExpanded}
									>
										{isExpanded ? (
											<ChevronUp className="size-4" />
										) : (
											<ChevronDown className="size-4" />
										)}
									</Button>
								)}
							</div>

							{/* Expanded: how-to-get instructions */}
							{isExpanded && item.status !== 'done' && (
								<div className="mt-3 ms-8 space-y-2 rounded-md bg-muted/50 p-3 text-sm">
									<p className="text-muted-foreground leading-relaxed">{howToGet}</p>

									{req.websiteUrl && (
										<a
											href={req.websiteUrl}
											target="_blank"
											rel="noopener noreferrer"
											className="inline-flex items-center gap-1 text-primary hover:underline"
										>
											{t('openWebsite')}
											<ExternalLink className="size-3" />
										</a>
									)}

									{req.typicalAvailability && (
										<p className="text-xs text-muted-foreground">
											{t('typicallyAvailable')}: {req.typicalAvailability}
										</p>
									)}
								</div>
							)}
						</div>
					)
				})}
			</CardContent>
		</Card>
	)
}

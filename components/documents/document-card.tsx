'use client'

import {
	CheckCircle2,
	Clock,
	FileText,
	Globe,
	MessageCircle,
	Settings2,
	AlertTriangle,
	XCircle,
} from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'

import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export type DocumentCardProps = {
	id: string
	filename: string
	docType: string
	detectedYear: number | null
	uploadedAt: string
	source: string
	extractionStatus: string | null
}

const sourceIconMap: Record<string, typeof Globe> = {
	web: Globe,
	telegram: MessageCircle,
	api: Settings2,
	email: Globe,
	manual: Globe,
}

const statusConfig: Record<
	string,
	{ icon: typeof CheckCircle2; className: string; key: string }
> = {
	ok: { icon: CheckCircle2, className: 'text-emerald-600 dark:text-emerald-400', key: 'statusOk' },
	partial: { icon: AlertTriangle, className: 'text-amber-600 dark:text-amber-400', key: 'statusPartial' },
	needs_review: {
		icon: AlertTriangle,
		className: 'text-amber-600 dark:text-amber-400',
		key: 'statusNeedsReview',
	},
	failed: { icon: XCircle, className: 'text-red-600 dark:text-red-400', key: 'statusFailed' },
}

function useRelativeTime(isoDate: string): string {
	const t = useTranslations('documents')
	const now = Date.now()
	const then = new Date(isoDate).getTime()
	const diffMs = now - then
	const diffMinutes = Math.floor(diffMs / 60_000)
	const diffHours = Math.floor(diffMs / 3_600_000)
	const diffDays = Math.floor(diffMs / 86_400_000)

	if (diffMinutes < 1) return t('justNow')
	if (diffHours < 1) return t('minutesAgo', { count: diffMinutes })
	if (diffDays < 1) return t('hoursAgo', { count: diffHours })
	return t('daysAgo', { count: diffDays })
}

function docTypeVariant(docType: string): 'default' | 'secondary' | 'outline' {
	if (docType === 'unknown' || docType === '') return 'outline'
	return 'secondary'
}

export function DocumentCard({
	id,
	filename,
	docType,
	detectedYear,
	uploadedAt,
	source,
	extractionStatus,
}: DocumentCardProps) {
	const t = useTranslations('documents')
	const relTime = useRelativeTime(uploadedAt)

	const SourceIcon = sourceIconMap[source] ?? Globe
	const status = extractionStatus ? statusConfig[extractionStatus] : null
	const StatusIcon = status?.icon ?? Clock
	const statusLabel = status ? t(status.key as 'statusOk') : t('statusPending')
	const statusColor = status?.className ?? 'text-muted-foreground'

	const docTypeLabel = docType && docType !== 'unknown'
		? t(docType as 'form_106')
		: t('unknownType')

	const sourceLabel = t(`source${source.charAt(0).toUpperCase()}${source.slice(1)}` as 'sourceWeb')

	return (
		<Link
			href={`/documents/${id}`}
			className="flex items-center gap-4 rounded-xl border bg-card p-4 text-card-foreground shadow-sm transition-colors hover:bg-accent"
		>
			<FileText className="size-8 shrink-0 text-muted-foreground" />

			<div className="flex min-w-0 flex-1 flex-col gap-1.5">
				<span className="truncate text-sm font-medium">{filename}</span>
				<div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
					<span className="inline-flex items-center gap-1">
						<SourceIcon className="size-3" />
						{sourceLabel}
					</span>
					<span>&middot;</span>
					<span>{relTime}</span>
					{detectedYear && (
						<>
							<span>&middot;</span>
							<span>{detectedYear}</span>
						</>
					)}
				</div>
			</div>

			<div className="flex shrink-0 items-center gap-2">
				<span className={cn('inline-flex items-center gap-1 text-xs font-medium', statusColor)}>
					<StatusIcon className="size-3.5" />
					{statusLabel}
				</span>
				<Badge variant={docTypeVariant(docType)}>{docTypeLabel}</Badge>
			</div>
		</Link>
	)
}

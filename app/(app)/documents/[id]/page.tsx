import {
	ArrowRight,
	CheckCircle2,
	AlertTriangle,
	XCircle,
	Clock,
	Download,
	Globe,
	MessageCircle,
	Settings2,
	FileText,
} from 'lucide-react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'

const sourceIconNames: Record<string, string> = {
	web: 'Globe',
	telegram: 'MessageCircle',
	api: 'Settings2',
}

const statusConfig: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; key: string }> = {
	ok: { variant: 'default', key: 'statusOk' },
	partial: { variant: 'secondary', key: 'statusPartial' },
	needs_review: { variant: 'secondary', key: 'statusNeedsReview' },
	failed: { variant: 'destructive', key: 'statusFailed' },
}

function SourceIcon({ source }: { source: string }) {
	switch (source) {
		case 'telegram':
			return <MessageCircle className="size-4" />
		case 'api':
			return <Settings2 className="size-4" />
		default:
			return <Globe className="size-4" />
	}
}

function StatusIcon({ status }: { status: string }) {
	switch (status) {
		case 'ok':
			return <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
		case 'partial':
		case 'needs_review':
			return <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
		case 'failed':
			return <XCircle className="size-4 text-red-600 dark:text-red-400" />
		default:
			return <Clock className="size-4 text-muted-foreground" />
	}
}

export default async function DocumentDetailPage({
	params,
}: {
	params: Promise<{ id: string }>
}) {
	const { id } = await params
	const t = await getTranslations('documents')

	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) redirect('/sign-in')

	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) redirect('/sign-in')

	const doc = await container.docRepo.findById(id)
	if (!doc || doc.userId !== user.id) notFound()

	// Fetch extraction versions and linked financial events in parallel
	const [extractionVersions, linkedEvents] = await Promise.all([
		container.extractionVersionRepo.findByDocumentId(id),
		container.financeService.getEventsByDocumentId(id),
	])

	const latestExtraction = extractionVersions[0] ?? null
	const extractionStatus = latestExtraction?.status ?? null
	const statusConf = extractionStatus ? statusConfig[extractionStatus] : null

	const docTypeLabel =
		doc.detectedDocType && doc.detectedDocType !== 'unknown'
			? t(doc.detectedDocType as 'form_106')
			: t('unknownType')

	const sourceKey = `source${doc.ingestedVia.charAt(0).toUpperCase()}${doc.ingestedVia.slice(1)}` as 'sourceWeb'

	const uploadDate = new Intl.DateTimeFormat('he-IL', {
		dateStyle: 'long',
		timeStyle: 'short',
	}).format(doc.uploadedAt)

	return (
		<div className="space-y-6">
			{/* Back link + title */}
			<div className="flex items-center gap-3">
				<Button variant="ghost" size="sm" asChild>
					<Link href="/documents">
						<ArrowRight className="size-4 rtl:rotate-180" />
						{t('backToDocuments')}
					</Link>
				</Button>
			</div>

			<h2 className="text-2xl font-bold">{t('detailTitle')}</h2>

			{/* Metadata card */}
			<Card>
				<CardHeader>
					<CardTitle>{t('metadata')}</CardTitle>
				</CardHeader>
				<CardContent>
					<dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
						<div>
							<dt className="text-sm text-muted-foreground">{t('filename')}</dt>
							<dd className="flex items-center gap-2 text-sm font-medium">
								<FileText className="size-4 shrink-0" />
								{doc.originalFilename}
							</dd>
						</div>
						<div>
							<dt className="text-sm text-muted-foreground">{t('formType')}</dt>
							<dd>
								<Badge variant="secondary">{docTypeLabel}</Badge>
							</dd>
						</div>
						<div>
							<dt className="text-sm text-muted-foreground">{t('year')}</dt>
							<dd className="text-sm font-medium">
								{doc.detectedYear ?? t('unknownYear')}
							</dd>
						</div>
						<div>
							<dt className="text-sm text-muted-foreground">{t('jurisdiction')}</dt>
							<dd className="text-sm font-medium">IL</dd>
						</div>
						<div>
							<dt className="text-sm text-muted-foreground">{t('uploadSource')}</dt>
							<dd className="flex items-center gap-2 text-sm font-medium">
								<SourceIcon source={doc.ingestedVia} />
								{t(sourceKey)}
							</dd>
						</div>
						<div>
							<dt className="text-sm text-muted-foreground">{t('uploadDate')}</dt>
							<dd className="text-sm font-medium">{uploadDate}</dd>
						</div>
					</dl>
				</CardContent>
			</Card>

			{/* Processing info card */}
			<Card>
				<CardHeader>
					<CardTitle>{t('processing')}</CardTitle>
				</CardHeader>
				<CardContent>
					<dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
						<div>
							<dt className="text-sm text-muted-foreground">{t('extractionStatus')}</dt>
							<dd className="flex items-center gap-2 text-sm font-medium">
								<StatusIcon status={extractionStatus ?? 'pending'} />
								{statusConf
									? t(statusConf.key as 'statusOk')
									: t('statusPending')}
								{statusConf && (
									<Badge variant={statusConf.variant}>
										{extractionStatus}
									</Badge>
								)}
							</dd>
						</div>
						<div>
							<dt className="text-sm text-muted-foreground">{t('confidenceScore')}</dt>
							<dd className="text-sm font-medium">
								{latestExtraction?.confidenceScore != null
									? `${Math.round(latestExtraction.confidenceScore * 100)}%`
									: '-'}
							</dd>
						</div>
						<div>
							<dt className="text-sm text-muted-foreground">{t('modelUsed')}</dt>
							<dd className="text-sm font-medium">
								{latestExtraction?.modelUsed ?? '-'}
							</dd>
						</div>
					</dl>
				</CardContent>
			</Card>

			{/* Linked financial events */}
			<Card>
				<CardHeader>
					<CardTitle>{t('linkedEvents')}</CardTitle>
				</CardHeader>
				<CardContent>
					{linkedEvents.length === 0 ? (
						<p className="text-sm text-muted-foreground">{t('noLinkedEvents')}</p>
					) : (
						<div className="overflow-x-auto">
							<table className="w-full text-sm">
								<thead>
									<tr className="border-b text-start text-muted-foreground">
										<th className="px-2 py-2 text-start font-medium">{t('eventCategory')}</th>
										<th className="px-2 py-2 text-start font-medium">{t('eventKind')}</th>
										<th className="px-2 py-2 text-start font-medium">{t('eventDate')}</th>
										<th className="px-2 py-2 text-end font-medium">{t('eventAmount')}</th>
									</tr>
								</thead>
								<tbody>
									{linkedEvents.map((evt) => (
										<tr key={evt.id} className="border-b last:border-b-0">
											<td className="px-2 py-2">
												<Badge variant="outline">{evt.category}</Badge>
											</td>
											<td className="px-2 py-2">{evt.kind}</td>
											<td className="px-2 py-2" dir="ltr">{evt.eventDate}</td>
											<td className="px-2 py-2 text-end tabular-nums" dir="ltr">
												{(Number(evt.amountMinor) / 100).toLocaleString('he-IL', {
													style: 'currency',
													currency: evt.currency,
												})}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
				</CardContent>
			</Card>

			{/* View original button */}
			{doc.blobUrl && (
				<div>
					<Button variant="outline" asChild>
						<a href={doc.blobUrl} target="_blank" rel="noopener noreferrer">
							<Download className="size-4" />
							{t('viewOriginal')}
						</a>
					</Button>
				</div>
			)}
		</div>
	)
}

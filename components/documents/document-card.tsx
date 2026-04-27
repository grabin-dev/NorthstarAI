import { FileText } from 'lucide-react'
import { useFormatter, useLocale } from 'next-intl'
import Link from 'next/link'

import { Badge } from '@/components/ui/badge'

export type DocumentCardProps = {
	id: string
	filename: string
	docType: string
	uploadedAt: string
	source: string
}

export function DocumentCard({ id, filename, docType, uploadedAt, source }: DocumentCardProps) {
	const format = useFormatter()
	const locale = useLocale()
	const dateLabel = format.dateTime(new Date(uploadedAt), { dateStyle: 'medium' })
	void locale // formatter already reads it from context; kept for clarity
	return (
		<Link
			href={`/documents/${id}`}
			className="flex items-center gap-4 rounded-xl border bg-card p-4 text-card-foreground shadow-sm transition-colors hover:bg-accent"
		>
			<FileText className="size-8 shrink-0 text-muted-foreground" />
			<div className="flex min-w-0 flex-1 flex-col gap-1">
				<span className="truncate text-sm font-medium">{filename}</span>
				<span className="text-xs text-muted-foreground">
					{dateLabel} &middot; {source}
				</span>
			</div>
			<Badge variant="secondary">{docType}</Badge>
		</Link>
	)
}

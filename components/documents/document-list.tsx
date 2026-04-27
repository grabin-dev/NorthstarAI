'use client'

import { FileText, SearchX } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useMemo } from 'react'

import type { DocumentCardProps } from '@/components/documents/document-card'
import { DocumentCard } from '@/components/documents/document-card'
import { EmptyState } from '@/components/ds/empty-state'

export function DocumentList({
	documents,
	emptyTitle,
	emptyDescription,
}: {
	documents: DocumentCardProps[]
	emptyTitle: string
	emptyDescription: string
}) {
	const t = useTranslations('documents')
	const searchParams = useSearchParams()

	const search = searchParams.get('search') ?? ''
	const formType = searchParams.get('formType') ?? ''
	const year = searchParams.get('year') ?? ''
	const source = searchParams.get('source') ?? ''
	const groupBy = searchParams.get('groupBy') ?? 'none'

	const filtered = useMemo(() => {
		let result = documents

		if (search) {
			const q = search.toLowerCase()
			result = result.filter((d) => d.filename.toLowerCase().includes(q))
		}

		if (formType) {
			result = result.filter((d) => d.docType === formType)
		}

		if (year) {
			const y = Number(year)
			result = result.filter((d) => d.detectedYear === y)
		}

		if (source) {
			result = result.filter((d) => d.source === source)
		}

		return result
	}, [documents, search, formType, year, source])

	if (documents.length === 0) {
		return <EmptyState icon={FileText} title={emptyTitle} description={emptyDescription} />
	}

	if (filtered.length === 0) {
		return (
			<EmptyState
				icon={SearchX}
				title={t('noResults')}
				description={t('noResultsDescription')}
			/>
		)
	}

	const hasActiveFilters = search || formType || year || source

	if (groupBy === 'year') {
		const groups = new Map<string, DocumentCardProps[]>()
		for (const doc of filtered) {
			const key = doc.detectedYear != null ? String(doc.detectedYear) : t('unknownYear')
			const list = groups.get(key) ?? []
			list.push(doc)
			groups.set(key, list)
		}

		const sortedKeys = [...groups.keys()].sort((a, b) => {
			const na = Number(a)
			const nb = Number(b)
			if (Number.isNaN(na) && Number.isNaN(nb)) return 0
			if (Number.isNaN(na)) return 1
			if (Number.isNaN(nb)) return -1
			return nb - na
		})

		return (
			<div className="space-y-6">
				{hasActiveFilters && (
					<p className="text-sm text-muted-foreground">
						{t('resultsCount', { count: filtered.length })}
					</p>
				)}
				{sortedKeys.map((key) => (
					<div key={key} className="space-y-2">
						<h3 className="text-lg font-semibold text-muted-foreground">{key}</h3>
						<div className="flex flex-col gap-3">
							{groups.get(key)!.map((doc) => (
								<DocumentCard key={doc.id} {...doc} />
							))}
						</div>
					</div>
				))}
			</div>
		)
	}

	return (
		<div className="space-y-3">
			{hasActiveFilters && (
				<p className="text-sm text-muted-foreground">
					{t('resultsCount', { count: filtered.length })}
				</p>
			)}
			<div className="flex flex-col gap-3">
				{filtered.map((doc) => (
					<DocumentCard key={doc.id} {...doc} />
				))}
			</div>
		</div>
	)
}

import { Upload } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { DocumentFilters } from '@/components/documents/document-filters'
import { DocumentList } from '@/components/documents/document-list'
import { Button } from '@/components/ui/button'
import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'

export default async function DocumentsPage() {
	const t = await getTranslations('documents')

	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) redirect('/sign-in')

	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) redirect('/sign-in')

	const docs = await container.docRepo.findByUserId(user.id, { limit: 200 })

	// Fetch latest extraction status for each document in parallel
	const extractionVersionsByDoc = await Promise.all(
		docs.map(async (d) => {
			const versions = await container.extractionVersionRepo.findByDocumentId(d.id)
			return { docId: d.id, latest: versions[0] ?? null }
		}),
	)
	const statusMap = new Map(
		extractionVersionsByDoc.map((ev) => [ev.docId, ev.latest?.status ?? null]),
	)

	const items = docs.map((d) => ({
		id: d.id,
		filename: d.originalFilename,
		docType: d.detectedDocType ?? 'unknown',
		detectedYear: d.detectedYear,
		uploadedAt: d.uploadedAt.toISOString(),
		source: d.ingestedVia,
		extractionStatus: statusMap.get(d.id) ?? null,
	}))

	// Compute available years for the filter dropdown
	const yearsSet = new Set(
		docs.map((d) => d.detectedYear).filter((y): y is number => y != null),
	)
	const availableYears = [...yearsSet].sort((a, b) => b - a)

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<h2 className="text-2xl font-bold">{t('title')}</h2>
				<Button asChild>
					<Link href="/upload">
						<Upload className="size-4" />
						{t('upload')}
					</Link>
				</Button>
			</div>

			<DocumentFilters availableYears={availableYears} />

			<DocumentList
				documents={items}
				emptyTitle={t('empty')}
				emptyDescription={t('emptyDescription')}
			/>
		</div>
	)
}

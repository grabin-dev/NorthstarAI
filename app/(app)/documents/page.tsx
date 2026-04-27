import { Upload } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { DocumentList } from '@/components/documents/document-list'
import { Button } from '@/components/ui/button'
import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'

export default async function DocumentsPage() {
	const t = await getTranslations('documents')
	const tNav = await getTranslations('nav')

	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) redirect('/sign-in')

	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) redirect('/sign-in')

	const docs = await container.docRepo.findByUserId(user.id, { limit: 100 })

	const items = docs.map((d) => ({
		id: d.id,
		filename: d.originalFilename,
		docType: d.detectedDocType ?? t('unknownType'),
		uploadedAt: d.uploadedAt.toISOString(),
		source: tNav(d.ingestedVia === 'telegram' ? 'chat' : 'upload'),
	}))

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
			<DocumentList
				documents={items}
				emptyTitle={t('empty')}
				emptyDescription={t('emptyDescription')}
			/>
		</div>
	)
}

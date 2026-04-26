import { FileText } from 'lucide-react'
import type { DocumentCardProps } from '@/components/documents/document-card'
import { DocumentCard } from '@/components/documents/document-card'
import { EmptyState } from '@/components/ds/empty-state'

export function DocumentList({ documents }: { documents: DocumentCardProps[] }) {
	if (documents.length === 0) {
		return (
			<EmptyState icon={FileText} title="אין מסמכים עדיין" description="העלו מסמך כדי להתחיל" />
		)
	}

	return (
		<div className="flex flex-col gap-3">
			{documents.map((doc) => (
				<DocumentCard key={doc.id} {...doc} />
			))}
		</div>
	)
}

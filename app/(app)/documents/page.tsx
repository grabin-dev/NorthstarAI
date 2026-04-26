import { Upload } from 'lucide-react'
import Link from 'next/link'
import { DocumentList } from '@/components/documents/document-list'
import { Button } from '@/components/ui/button'

export default function DocumentsPage() {
	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<h2 className="text-2xl font-bold">מסמכים</h2>
				<Button asChild>
					<Link href="/upload">
						<Upload className="size-4" />
						העלאת מסמך
					</Link>
				</Button>
			</div>
			<DocumentList documents={[]} />
		</div>
	)
}

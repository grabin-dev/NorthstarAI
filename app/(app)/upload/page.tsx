'use client'

import { useCallback, useState } from 'react'
import { toast } from 'sonner'

import { FileDropZone } from '@/components/ds/file-drop-zone'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const ACCEPTED_TYPES = 'application/pdf,image/jpeg,image/png,image/webp'
const MAX_SIZE_MB = 25

export default function UploadPage() {
	const [uploading, setUploading] = useState(false)

	const handleFileSelected = useCallback(async (file: File) => {
		setUploading(true)
		try {
			const formData = new FormData()
			formData.append('file', file)

			const res = await fetch('/api/v1/upload', {
				method: 'POST',
				body: formData,
			})

			const json = await res.json()

			if (!res.ok) {
				toast.error(json.error?.message ?? 'העלאה נכשלה')
				return
			}

			toast.success(`הקובץ ${file.name} הועלה בהצלחה`)
		} catch {
			toast.error('שגיאת רשת — נסה שוב')
		} finally {
			setUploading(false)
		}
	}, [])

	return (
		<div className="mx-auto max-w-lg space-y-6">
			<Card>
				<CardHeader>
					<CardTitle>העלאת מסמכים</CardTitle>
				</CardHeader>
				<CardContent>
					<FileDropZone
						onFileSelected={handleFileSelected}
						accept={ACCEPTED_TYPES}
						maxSizeMb={MAX_SIZE_MB}
						disabled={uploading}
					/>
				</CardContent>
			</Card>
		</div>
	)
}

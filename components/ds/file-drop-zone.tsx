'use client'

import { Upload } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'

import { cn } from '@/lib/utils'

export type FileDropZoneProps = {
	onFileSelected: (file: File) => void
	accept: string
	maxSizeMb: number
	disabled?: boolean
}

export function FileDropZone({
	onFileSelected,
	accept,
	maxSizeMb,
	disabled = false,
}: FileDropZoneProps) {
	const [isDragOver, setIsDragOver] = useState(false)
	const inputRef = useRef<HTMLInputElement>(null)

	const handleFile = useCallback(
		(file: File | undefined) => {
			if (!file || disabled) return
			if (file.size > maxSizeMb * 1024 * 1024) return
			onFileSelected(file)
		},
		[disabled, maxSizeMb, onFileSelected],
	)

	const handleDragOver = useCallback(
		(e: React.DragEvent) => {
			e.preventDefault()
			if (!disabled) setIsDragOver(true)
		},
		[disabled],
	)

	const handleDragLeave = useCallback((e: React.DragEvent) => {
		e.preventDefault()
		setIsDragOver(false)
	}, [])

	const handleDrop = useCallback(
		(e: React.DragEvent) => {
			e.preventDefault()
			setIsDragOver(false)
			handleFile(e.dataTransfer.files[0])
		},
		[handleFile],
	)

	const handleChange = useCallback(
		(e: React.ChangeEvent<HTMLInputElement>) => {
			handleFile(e.target.files?.[0])
		},
		[handleFile],
	)

	const handleClick = useCallback(() => {
		if (!disabled) inputRef.current?.click()
	}, [disabled])

	return (
		<button
			type="button"
			tabIndex={disabled ? -1 : 0}
			onClick={handleClick}
			onDragOver={handleDragOver}
			onDragLeave={handleDragLeave}
			onDrop={handleDrop}
			disabled={disabled}
			className={cn(
				'flex w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-8 transition-colors',
				isDragOver
					? 'border-primary bg-primary/5'
					: 'border-muted-foreground/25 hover:border-muted-foreground/50',
				disabled && 'pointer-events-none cursor-not-allowed opacity-50',
			)}
		>
			<Upload className="size-10 text-muted-foreground" />
			<p className="text-sm text-muted-foreground">גרור קובץ לכאן או לחץ לבחירה</p>
			<input
				ref={inputRef}
				type="file"
				accept={accept}
				capture="environment"
				onChange={handleChange}
				className="hidden"
				disabled={disabled}
			/>
		</button>
	)
}

'use client'

import { AlertTriangle } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function ErrorState({
	message,
	onRetry,
	className,
}: {
	message?: string
	onRetry?: () => void
	className?: string
}) {
	const t = useTranslations('common')

	return (
		<div
			className={cn('flex flex-col items-center justify-center gap-4 py-12 text-center', className)}
		>
			<AlertTriangle className="size-12 text-destructive" />
			<div className="flex flex-col gap-1">
				<h3 className="text-lg font-semibold">{t('error')}</h3>
				{message && <p className="text-sm text-muted-foreground">{message}</p>}
			</div>
			{onRetry && (
				<Button variant="outline" onClick={onRetry}>
					{t('retry')}
				</Button>
			)}
		</div>
	)
}

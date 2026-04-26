'use client'

import { useTranslations } from 'next-intl'

import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const levelClasses = {
	confirmed:
		'border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
	partial:
		'border-transparent bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
	estimated: 'border-transparent bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
	missing: 'border-transparent bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
} as const

export function ConfidenceBadge({
	level,
	className,
}: {
	level: 'confirmed' | 'partial' | 'estimated' | 'missing'
	className?: string
}) {
	const t = useTranslations('confidence')

	return <Badge className={cn(levelClasses[level], className)}>{t(level)}</Badge>
}

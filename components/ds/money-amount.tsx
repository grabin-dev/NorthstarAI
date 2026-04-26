'use client'

import { useLocale } from 'next-intl'

import type { MoneyMinor } from '@/lib/shared/types/money'
import { formatMoney } from '@/lib/shared/types/money'
import { cn } from '@/lib/utils'

const sizeClasses = {
	sm: 'text-sm',
	md: 'text-base',
	lg: 'text-xl font-semibold',
} as const

export function MoneyAmount({
	value,
	className,
	size = 'md',
}: {
	value: MoneyMinor
	className?: string
	size?: 'sm' | 'md' | 'lg'
}) {
	const locale = useLocale()

	return (
		<span dir="ltr" className={cn('tabular-nums', sizeClasses[size], className)}>
			{formatMoney(value, locale)}
		</span>
	)
}

import type { LucideIcon } from 'lucide-react'
import { ArrowDown, ArrowRight, ArrowUp } from 'lucide-react'

import { ConfidenceBadge } from '@/components/ds/confidence-badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { cn } from '@/lib/utils'

type ConfidenceLevel = 'confirmed' | 'partial' | 'estimated' | 'missing'

export interface KpiCardProps {
	label: string
	value: string | React.ReactNode
	confidence?: ConfidenceLevel
	icon?: LucideIcon
	trend?: {
		direction: 'up' | 'down' | 'flat'
		label: string
	}
	className?: string
}

const trendIcons = {
	up: ArrowUp,
	down: ArrowDown,
	flat: ArrowRight,
} as const

const trendColors = {
	up: 'text-emerald-600 dark:text-emerald-400',
	down: 'text-red-600 dark:text-red-400',
	flat: 'text-muted-foreground',
} as const

export function KpiCard({ label, value, confidence, icon: Icon, trend, className }: KpiCardProps) {
	const TrendIcon = trend ? trendIcons[trend.direction] : null

	return (
		<Card className={cn('relative', className)}>
			<CardHeader>
				<div className="flex items-start justify-between">
					<span className="text-sm text-muted-foreground">{label}</span>
					{Icon && <Icon className="size-5 text-muted-foreground" />}
				</div>
			</CardHeader>
			<CardContent className="flex flex-col gap-2">
				<span className="text-2xl font-bold tabular-nums" dir="ltr">
					{value}
				</span>
				<div className="flex items-center gap-2">
					{trend && TrendIcon && (
						<span
							className={cn(
								'inline-flex items-center gap-1 text-xs font-medium',
								trendColors[trend.direction],
							)}
						>
							<TrendIcon className="size-3" />
							{trend.label}
						</span>
					)}
					{confidence && <ConfidenceBadge level={confidence} />}
				</div>
			</CardContent>
		</Card>
	)
}

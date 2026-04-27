'use client'

import type { ComponentProps, ReactNode } from 'react'
import { ResponsiveContainer } from 'recharts'

import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

/** Default chart color palette mapped to CSS variables from design tokens. */
export const CHART_COLORS = [
	'var(--color-chart-1)',
	'var(--color-chart-2)',
	'var(--color-chart-3)',
	'var(--color-chart-4)',
	'var(--color-chart-5)',
	'var(--color-chart-6)',
	'var(--color-chart-7)',
	'var(--color-chart-8)',
] as const

type ChartShellProps = {
	title?: string | undefined
	description?: string | undefined
	loading?: boolean | undefined
	empty?: boolean | undefined
	emptyMessage?: string | undefined
	height?: number | undefined
	children: ReactNode
	className?: string | undefined
}

function ChartSkeleton({ height }: { height: number }) {
	return (
		<div className="flex flex-col gap-3">
			<Skeleton className="h-4 w-1/4" />
			<Skeleton className="w-full rounded-lg" style={{ height }} />
		</div>
	)
}

function ChartEmpty({ message }: { message: string }) {
	return (
		<div className="text-muted-foreground flex items-center justify-center py-12 text-sm">
			{message}
		</div>
	)
}

export function ChartShell({
	title,
	description,
	loading,
	empty,
	emptyMessage = 'No data available',
	height = 300,
	children,
	className,
}: ChartShellProps) {
	if (loading) {
		return (
			<div data-slot="chart-shell" className={cn('flex flex-col gap-3', className)}>
				<ChartSkeleton height={height} />
			</div>
		)
	}

	return (
		<div data-slot="chart-shell" className={cn('flex flex-col gap-3', className)}>
			{(title || description) && (
				<div className="flex flex-col gap-0.5">
					{title && <h3 className="text-foreground text-sm font-medium">{title}</h3>}
					{description && (
						<p className="text-muted-foreground text-xs">{description}</p>
					)}
				</div>
			)}
			{empty ? (
				<ChartEmpty message={emptyMessage} />
			) : (
				<ResponsiveContainer width="100%" height={height}>
					{children as React.ReactElement}
				</ResponsiveContainer>
			)}
		</div>
	)
}

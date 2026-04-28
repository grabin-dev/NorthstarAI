'use client'

import type { ComponentProps } from 'react'
import {
	Bar,
	CartesianGrid,
	Legend,
	BarChart as RechartsBarChart,
	Tooltip,
	XAxis,
	YAxis,
} from 'recharts'
import { cn } from '@/lib/utils'
import { CHART_COLORS, ChartShell } from './chart-shell'

export type BarCategory = {
	key: string
	label: string
	color?: string
	stackId?: string
}

type BarChartProps = Omit<ComponentProps<'div'>, 'children'> & {
	data: Record<string, unknown>[] | undefined
	categories: BarCategory[]
	xAxisKey?: string
	title?: string
	description?: string
	height?: number
	showLegend?: boolean
	showGrid?: boolean
}

export function BarChart({
	data,
	categories,
	xAxisKey = 'name',
	title,
	description,
	height = 300,
	showLegend = true,
	showGrid = true,
	className,
	...props
}: BarChartProps) {
	const loading = data === undefined
	const empty = data !== undefined && data.length === 0

	return (
		<ChartShell
			title={title}
			description={description}
			loading={loading}
			empty={empty}
			height={height}
			className={cn(className)}
			{...props}
		>
			<RechartsBarChart data={data ?? []}>
				{showGrid && <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />}
				<XAxis
					dataKey={xAxisKey}
					tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
					tickLine={false}
					axisLine={{ stroke: 'var(--border)' }}
				/>
				<YAxis
					tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
					tickLine={false}
					axisLine={false}
					width={60}
				/>
				<Tooltip
					contentStyle={{
						backgroundColor: 'var(--popover)',
						borderColor: 'var(--border)',
						borderRadius: '0.375rem',
						color: 'var(--popover-foreground)',
						fontSize: '0.75rem',
					}}
				/>
				{showLegend && (
					<Legend
						verticalAlign="bottom"
						iconType="rect"
						iconSize={10}
						wrapperStyle={{ fontSize: '0.75rem' }}
					/>
				)}
				{categories.map((cat, i) => (
					<Bar
						key={cat.key}
						dataKey={cat.key}
						name={cat.label}
						fill={cat.color ?? CHART_COLORS[i % CHART_COLORS.length] ?? '#6366f1'}
						{...(cat.stackId ? { stackId: cat.stackId } : {})}
						radius={cat.stackId ? 0 : [4, 4, 0, 0]}
					/>
				))}
			</RechartsBarChart>
		</ChartShell>
	)
}

'use client'

import type { ComponentProps } from 'react'
import {
	Cell,
	Legend,
	Pie,
	PieChart,
	Tooltip,
} from 'recharts'

import { CHART_COLORS, ChartShell } from './chart-shell'
import { cn } from '@/lib/utils'

export type DonutDatum = {
	name: string
	value: number
	color?: string
}

type DonutChartProps = Omit<ComponentProps<'div'>, 'children'> & {
	data: DonutDatum[] | undefined
	title?: string
	description?: string
	height?: number
	innerRadius?: number | string
	outerRadius?: number | string
	showLegend?: boolean
}

export function DonutChart({
	data,
	title,
	description,
	height = 300,
	innerRadius = '55%',
	outerRadius = '80%',
	showLegend = true,
	className,
	...props
}: DonutChartProps) {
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
			<PieChart>
				<Pie
					data={data ?? []}
					dataKey="value"
					nameKey="name"
					cx="50%"
					cy="50%"
					innerRadius={innerRadius}
					outerRadius={outerRadius}
					paddingAngle={2}
					strokeWidth={0}
				>
					{(data ?? []).map((entry, i) => (
						<Cell
							key={entry.name}
							fill={entry.color ?? CHART_COLORS[i % CHART_COLORS.length]}
						/>
					))}
				</Pie>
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
						iconType="circle"
						iconSize={8}
						wrapperStyle={{ fontSize: '0.75rem' }}
					/>
				)}
			</PieChart>
		</ChartShell>
	)
}

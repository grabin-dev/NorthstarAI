'use client'

import type { ComponentProps } from 'react'
import {
	CartesianGrid,
	Legend,
	Line,
	LineChart as RechartsLineChart,
	Tooltip,
	XAxis,
	YAxis,
} from 'recharts'
import { cn } from '@/lib/utils'
import { CHART_COLORS, ChartShell } from './chart-shell'

export type LineSeries = {
	key: string
	label: string
	color?: string
	dashed?: boolean
}

type LineChartProps = Omit<ComponentProps<'div'>, 'children'> & {
	data: Record<string, unknown>[] | undefined
	series: LineSeries[]
	xAxisKey?: string
	title?: string
	description?: string
	height?: number
	showLegend?: boolean
	showGrid?: boolean
	dateFormat?: (value: string) => string
}

export function LineChart({
	data,
	series,
	xAxisKey = 'date',
	title,
	description,
	height = 300,
	showLegend = true,
	showGrid = true,
	dateFormat,
	className,
	...props
}: LineChartProps) {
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
			<RechartsLineChart data={data ?? []}>
				{showGrid && <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />}
				<XAxis
					dataKey={xAxisKey}
					tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
					tickLine={false}
					axisLine={{ stroke: 'var(--border)' }}
					{...(dateFormat ? { tickFormatter: dateFormat } : {})}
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
						iconType="line"
						iconSize={14}
						wrapperStyle={{ fontSize: '0.75rem' }}
					/>
				)}
				{series.map((s, i) => (
					<Line
						key={s.key}
						type="monotone"
						dataKey={s.key}
						name={s.label}
						stroke={s.color ?? CHART_COLORS[i % CHART_COLORS.length]}
						strokeWidth={2}
						{...(s.dashed ? { strokeDasharray: '5 5' } : {})}
						dot={false}
						activeDot={{ r: 4 }}
					/>
				))}
			</RechartsLineChart>
		</ChartShell>
	)
}

'use client'

import { useMemo } from 'react'
import type { ComponentProps } from 'react'
import {
	Bar,
	BarChart,
	CartesianGrid,
	Cell,
	Tooltip,
	XAxis,
	YAxis,
} from 'recharts'

import { ChartShell } from './chart-shell'
import { cn } from '@/lib/utils'

export type WaterfallDatum = {
	name: string
	value: number
	/** Override color for this segment. */
	color?: string
}

type WaterfallChartProps = Omit<ComponentProps<'div'>, 'children'> & {
	data: WaterfallDatum[] | undefined
	title?: string
	description?: string
	height?: number
	positiveColor?: string
	negativeColor?: string
	totalColor?: string
}

type StackedDatum = {
	name: string
	/** Invisible base segment. */
	base: number
	/** Visible segment height. */
	value: number
	/** Raw signed value for tooltip. */
	raw: number
	color: string
}

export function WaterfallChart({
	data,
	title,
	description,
	height = 300,
	positiveColor = 'var(--color-chart-2)',
	negativeColor = 'var(--color-chart-3)',
	totalColor = 'var(--color-chart-1)',
	className,
	...props
}: WaterfallChartProps) {
	const loading = data === undefined
	const empty = data !== undefined && data.length === 0

	const stacked = useMemo<StackedDatum[]>(() => {
		if (!data || data.length === 0) return []

		const result: StackedDatum[] = []
		let cumulative = 0

		for (let i = 0; i < data.length; i++) {
			const d = data[i]!
			const isLast = i === data.length - 1

			if (isLast) {
				// Total bar starts from 0
				result.push({
					name: d.name,
					base: 0,
					value: cumulative + d.value,
					raw: cumulative + d.value,
					color: d.color ?? totalColor,
				})
			} else if (d.value >= 0) {
				result.push({
					name: d.name,
					base: cumulative,
					value: d.value,
					raw: d.value,
					color: d.color ?? positiveColor,
				})
				cumulative += d.value
			} else {
				result.push({
					name: d.name,
					base: cumulative + d.value,
					value: Math.abs(d.value),
					raw: d.value,
					color: d.color ?? negativeColor,
				})
				cumulative += d.value
			}
		}

		return result
	}, [data, positiveColor, negativeColor, totalColor])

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
			<BarChart data={stacked}>
				<CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
				<XAxis
					dataKey="name"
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
					formatter={(_value: unknown, name: string, item: { payload: StackedDatum }) => {
						if (name === 'base') return [null, null]
						return [item.payload.raw.toLocaleString(), item.payload.name]
					}}
				/>
				{/* Invisible base segment */}
				<Bar dataKey="base" stackId="waterfall" fill="transparent" radius={0} />
				{/* Visible value segment */}
				<Bar dataKey="value" stackId="waterfall" radius={[4, 4, 0, 0]}>
					{stacked.map((entry) => (
						<Cell key={entry.name} fill={entry.color} />
					))}
				</Bar>
			</BarChart>
		</ChartShell>
	)
}

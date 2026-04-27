'use client'

import { useTranslations } from 'next-intl'
import {
	Bar,
	BarChart,
	CartesianGrid,
	Legend,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from 'recharts'

export type IncomeCompositionDatum = {
	year: number
	salary: number
	bonus: number
	equity: number
	other: number
}

const COLORS = {
	salary: '#6366f1', // indigo-500
	bonus: '#f59e0b', // amber-500
	equity: '#10b981', // emerald-500
	other: '#8b5cf6', // violet-500
} as const

export function IncomeCompositionChart({
	data,
}: {
	data: IncomeCompositionDatum[]
}) {
	const t = useTranslations('charts')

	if (data.length === 0) {
		return (
			<div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
				{t('noData')}
			</div>
		)
	}

	return (
		<div dir="ltr" className="h-72 w-full">
			<ResponsiveContainer width="100%" height="100%">
				<BarChart data={data} margin={{ top: 8, right: 16, bottom: 8, left: 16 }}>
					<CartesianGrid strokeDasharray="3 3" className="stroke-border" />
					<XAxis dataKey="year" tick={{ fontSize: 12 }} className="fill-muted-foreground" />
					<YAxis
						tickFormatter={(v: number) =>
							v >= 1_000_000
								? `${(v / 1_000_000).toFixed(1)}M`
								: v >= 1_000
									? `${(v / 1_000).toFixed(0)}K`
									: String(v)
						}
						tick={{ fontSize: 12 }}
						className="fill-muted-foreground"
					/>
					<Tooltip
						contentStyle={{
							backgroundColor: 'hsl(var(--card))',
							borderColor: 'hsl(var(--border))',
							borderRadius: '0.5rem',
							color: 'hsl(var(--card-foreground))',
						}}
						formatter={(value: number, name: string) => [
							new Intl.NumberFormat('en', { style: 'decimal', maximumFractionDigits: 0 }).format(
								value,
							),
							t(`incomeKind_${name}`),
						]}
					/>
					<Legend formatter={(value: string) => t(`incomeKind_${value}`)} />
					<Bar dataKey="salary" stackId="income" fill={COLORS.salary} radius={[0, 0, 0, 0]} />
					<Bar dataKey="bonus" stackId="income" fill={COLORS.bonus} />
					<Bar dataKey="equity" stackId="income" fill={COLORS.equity} />
					<Bar
						dataKey="other"
						stackId="income"
						fill={COLORS.other}
						radius={[4, 4, 0, 0]}
					/>
				</BarChart>
			</ResponsiveContainer>
		</div>
	)
}

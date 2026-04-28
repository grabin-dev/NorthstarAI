'use client'

import { useTranslations } from 'next-intl'
import {
	Bar,
	BarChart,
	CartesianGrid,
	Cell,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from 'recharts'

export type HoldingsDatum = {
	symbol: string
	pct: number
	valueMajor: number
}

const COLORS = [
	'#6366f1', // indigo
	'#10b981', // emerald
	'#f59e0b', // amber
	'#ef4444', // red
	'#8b5cf6', // violet
	'#ec4899', // pink
	'#14b8a6', // teal
	'#f97316', // orange
]

export function HoldingsBarChart({ data }: { data: HoldingsDatum[] }) {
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
				<BarChart data={data} layout="vertical" margin={{ top: 8, right: 24, bottom: 8, left: 64 }}>
					<CartesianGrid strokeDasharray="3 3" className="stroke-border" />
					<XAxis
						type="number"
						domain={[0, 100]}
						tickFormatter={(v: number) => `${v}%`}
						tick={{ fontSize: 12 }}
						className="fill-muted-foreground"
					/>
					<YAxis
						type="category"
						dataKey="symbol"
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
						formatter={(value: number, _name: string, props: { payload?: HoldingsDatum }) => {
							const d = props.payload
							if (!d) return [`${value.toFixed(1)}%`, t('holdingsConcentration')]
							return [
								`${value.toFixed(1)}% ($${new Intl.NumberFormat('en', { maximumFractionDigits: 0 }).format(d.valueMajor)})`,
								t('holdingsConcentration'),
							]
						}}
					/>
					<Bar dataKey="pct" radius={[0, 4, 4, 0]}>
						{data.map((entry, index) => (
							<Cell key={entry.symbol} fill={COLORS[index % COLORS.length]} />
						))}
					</Bar>
				</BarChart>
			</ResponsiveContainer>
		</div>
	)
}

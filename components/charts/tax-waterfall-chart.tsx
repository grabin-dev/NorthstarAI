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

export type TaxWaterfallInput = {
	grossIncome: number
	incomeTax: number
	bituachLeumi: number
	healthTax: number
	netIncome: number
}

type WaterfallBar = {
	name: string
	base: number
	value: number
	color: string
}

const COLORS = {
	gross: '#6366f1',
	deduction: '#ef4444',
	net: '#10b981',
} as const

export function TaxWaterfallChart({ data }: { data: TaxWaterfallInput }) {
	const t = useTranslations('charts')

	if (data.grossIncome === 0) {
		return (
			<div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
				{t('noData')}
			</div>
		)
	}

	const bars: WaterfallBar[] = [
		{
			name: t('waterfallGross'),
			base: 0,
			value: data.grossIncome,
			color: COLORS.gross,
		},
		{
			name: t('waterfallIncomeTax'),
			base: data.grossIncome - data.incomeTax,
			value: data.incomeTax,
			color: COLORS.deduction,
		},
		{
			name: t('waterfallBituachLeumi'),
			base: data.grossIncome - data.incomeTax - data.bituachLeumi,
			value: data.bituachLeumi,
			color: COLORS.deduction,
		},
		{
			name: t('waterfallHealthTax'),
			base: data.grossIncome - data.incomeTax - data.bituachLeumi - data.healthTax,
			value: data.healthTax,
			color: COLORS.deduction,
		},
		{
			name: t('waterfallNet'),
			base: 0,
			value: data.netIncome,
			color: COLORS.net,
		},
	]

	return (
		<div dir="ltr" className="h-72 w-full">
			<ResponsiveContainer width="100%" height="100%">
				<BarChart data={bars} margin={{ top: 8, right: 16, bottom: 8, left: 16 }}>
					<CartesianGrid strokeDasharray="3 3" className="stroke-border" />
					<XAxis dataKey="name" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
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
						formatter={(value: number) => [
							new Intl.NumberFormat('en', {
								style: 'decimal',
								maximumFractionDigits: 0,
							}).format(value),
						]}
					/>
					{/* invisible base bar */}
					<Bar dataKey="base" stackId="waterfall" fill="transparent" />
					<Bar dataKey="value" stackId="waterfall" radius={[4, 4, 0, 0]}>
						{bars.map((entry, index) => (
							<Cell key={`cell-${index}`} fill={entry.color} />
						))}
					</Bar>
				</BarChart>
			</ResponsiveContainer>
		</div>
	)
}

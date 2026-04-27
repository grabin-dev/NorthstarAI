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

export type VestTimelineDatum = {
	date: string
	vested: number
	unvested: number
}

export function VestTimelineChart({ data }: { data: VestTimelineDatum[] }) {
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
					<XAxis dataKey="date" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
					<YAxis
						tickFormatter={(v: number) =>
							v >= 1_000 ? `${(v / 1_000).toFixed(1)}K` : String(v)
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
							new Intl.NumberFormat('en', {
								style: 'decimal',
								maximumFractionDigits: 2,
							}).format(value),
							name === 'vested' ? t('vestShares') : t('unvestedShares'),
						]}
					/>
					<Legend
						formatter={(value: string) =>
							value === 'vested' ? t('vestShares') : t('unvestedShares')
						}
					/>
					<Bar dataKey="vested" stackId="vest" fill="#10b981" radius={[0, 0, 0, 0]} />
					<Bar
						dataKey="unvested"
						stackId="vest"
						fill="#6b7280"
						opacity={0.4}
						radius={[4, 4, 0, 0]}
					/>
				</BarChart>
			</ResponsiveContainer>
		</div>
	)
}

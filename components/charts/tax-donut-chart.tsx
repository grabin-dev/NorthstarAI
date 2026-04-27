'use client'

import { useTranslations } from 'next-intl'
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

export type TaxDonutDatum = {
	name: string
	value: number
	labelKey: string
}

const COLORS = ['#6366f1', '#f59e0b', '#10b981', '#ef4444']

export function TaxDonutChart({ data }: { data: TaxDonutDatum[] }) {
	const t = useTranslations('charts')

	if (data.length === 0 || data.every((d) => d.value === 0)) {
		return (
			<div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
				{t('noData')}
			</div>
		)
	}

	const nonZero = data.filter((d) => d.value > 0)

	return (
		<div dir="ltr" className="h-72 w-full">
			<ResponsiveContainer width="100%" height="100%">
				<PieChart>
					<Pie
						data={nonZero}
						cx="50%"
						cy="50%"
						innerRadius={60}
						outerRadius={90}
						paddingAngle={2}
						dataKey="value"
						nameKey="name"
					>
						{nonZero.map((_entry, index) => (
							<Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
						))}
					</Pie>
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
					<Legend />
				</PieChart>
			</ResponsiveContainer>
		</div>
	)
}

'use client'

import { useTranslations } from 'next-intl'
import {
	Bar,
	BarChart,
	CartesianGrid,
	Cell,
	ReferenceLine,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from 'recharts'

export type TaxBracketDatum = {
	label: string
	fromMinor: number
	toMinor: number | null
	ratePct: number
	/** Width in currency units (toMinor - fromMinor), capped for display. */
	width: number
}

type Props = {
	brackets: TaxBracketDatum[]
	/** User's annual gross income in minor units. */
	userIncomeMinor: number
	currency: string
}

const BRACKET_COLORS = [
	'#22c55e', // green-500  — 10%
	'#84cc16', // lime-500   — 14%
	'#eab308', // yellow-500 — 20%
	'#f97316', // orange-500 — 31%
	'#ef4444', // red-500    — 35%
	'#dc2626', // red-600    — 47%
	'#991b1b', // red-900    — 50%
]

function fmtAmount(v: number): string {
	const major = v / 100
	if (major >= 1_000_000) return `${(major / 1_000_000).toFixed(1)}M`
	if (major >= 1_000) return `${(major / 1_000).toFixed(0)}K`
	return String(Math.round(major))
}

export function TaxBracketChart({ brackets, userIncomeMinor }: Props) {
	const t = useTranslations('charts')

	if (brackets.length === 0) {
		return (
			<div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
				{t('noData')}
			</div>
		)
	}

	const chartData = brackets.map((b, i) => ({
		name: `${b.ratePct}%`,
		width: b.width / 100, // convert minor units to major for display
		ratePct: b.ratePct,
		from: b.fromMinor / 100,
		to: b.toMinor ? b.toMinor / 100 : null,
		index: i,
	}))

	const userIncomeMajor = userIncomeMinor / 100

	return (
		<div dir="ltr" className="h-72 w-full">
			<ResponsiveContainer width="100%" height="100%">
				<BarChart
					data={chartData}
					layout="vertical"
					margin={{ top: 8, right: 24, bottom: 8, left: 48 }}
				>
					<CartesianGrid strokeDasharray="3 3" className="stroke-border" />
					<XAxis
						type="number"
						tickFormatter={(v: number) => fmtAmount(v * 100)}
						tick={{ fontSize: 11 }}
						className="fill-muted-foreground"
					/>
					<YAxis
						type="category"
						dataKey="name"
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
						formatter={(
							value: number,
							_name: string,
							props: { payload?: (typeof chartData)[0] },
						) => {
							const d = props.payload
							if (!d) return [String(value), t('bracketRange')]
							const fromStr = fmtAmount(d.from * 100)
							const toStr = d.to ? fmtAmount(d.to * 100) : `${t('bracketUnlimited')}`
							return [`${fromStr} - ${toStr} (${d.ratePct}%)`, t('bracketRange')]
						}}
					/>
					<Bar dataKey="width" radius={[0, 4, 4, 0]}>
						{chartData.map((entry) => (
							<Cell
								key={`bracket-${entry.from}-${entry.to ?? 'up'}-${entry.ratePct}`}
								fill={BRACKET_COLORS[entry.index % BRACKET_COLORS.length]}
								opacity={userIncomeMajor > entry.from ? 1 : 0.3}
							/>
						))}
					</Bar>
					{userIncomeMajor > 0 && (
						<ReferenceLine
							x={userIncomeMajor}
							stroke="#3b82f6"
							strokeWidth={2}
							strokeDasharray="6 3"
							label={{
								value: t('bracketYourIncome'),
								position: 'top',
								fill: '#3b82f6',
								fontSize: 12,
							}}
						/>
					)}
				</BarChart>
			</ResponsiveContainer>
		</div>
	)
}

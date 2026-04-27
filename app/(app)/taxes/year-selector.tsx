'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'

export function TaxYearSelector({
	years,
	selected,
}: {
	years: number[]
	selected: number
}) {
	const t = useTranslations('taxes')
	const router = useRouter()
	const searchParams = useSearchParams()

	function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
		const params = new URLSearchParams(searchParams.toString())
		params.set('year', e.target.value)
		router.push(`?${params.toString()}`)
	}

	return (
		<label className="flex items-center gap-2 text-sm text-muted-foreground">
			{t('yearLabel')}
			<select
				value={selected}
				onChange={handleChange}
				className="rounded-md border bg-background px-2 py-1 text-sm"
			>
				{years.map((y) => (
					<option key={y} value={y}>
						{y}
					</option>
				))}
			</select>
		</label>
	)
}

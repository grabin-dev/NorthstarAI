'use client'

import { Globe, Layers, MessageCircle, Search, Settings2 } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useCallback, useTransition } from 'react'

const FORM_TYPES = ['form_106', 'schwab_holdings', 'trustee_statement', 'unknown'] as const
const SOURCES = ['web', 'telegram', 'api', 'email', 'manual'] as const

const sourceIcons: Record<string, typeof Globe> = {
	web: Globe,
	telegram: MessageCircle,
	api: Settings2,
	email: Globe,
	manual: Globe,
}

export type DocumentFilterValues = {
	search: string
	formType: string
	year: string
	source: string
	groupBy: 'none' | 'year'
}

export function DocumentFilters({
	availableYears,
}: {
	availableYears: number[]
}) {
	const t = useTranslations('documents')
	const router = useRouter()
	const searchParams = useSearchParams()
	const [isPending, startTransition] = useTransition()

	const currentSearch = searchParams.get('search') ?? ''
	const currentFormType = searchParams.get('formType') ?? ''
	const currentYear = searchParams.get('year') ?? ''
	const currentSource = searchParams.get('source') ?? ''
	const currentGroupBy = (searchParams.get('groupBy') ?? 'none') as 'none' | 'year'

	const updateParam = useCallback(
		(key: string, value: string) => {
			const params = new URLSearchParams(searchParams.toString())
			if (value) {
				params.set(key, value)
			} else {
				params.delete(key)
			}
			startTransition(() => {
				router.push(`?${params.toString()}`)
			})
		},
		[router, searchParams],
	)

	return (
		<div className="flex flex-col gap-3">
			{/* Search bar */}
			<div className="relative">
				<Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
				<input
					type="text"
					defaultValue={currentSearch}
					placeholder={t('searchPlaceholder')}
					onChange={(e) => updateParam('search', e.target.value)}
					className="w-full rounded-lg border bg-background py-2 pe-3 ps-9 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
				/>
			</div>

			{/* Filter row */}
			<div className="flex flex-wrap items-center gap-2">
				{/* Form type filter */}
				<select
					value={currentFormType}
					onChange={(e) => updateParam('formType', e.target.value)}
					className="rounded-md border bg-background px-3 py-1.5 text-sm"
				>
					<option value="">{t('allTypes')}</option>
					{FORM_TYPES.map((type) => (
						<option key={type} value={type}>
							{t(type)}
						</option>
					))}
				</select>

				{/* Year filter */}
				<select
					value={currentYear}
					onChange={(e) => updateParam('year', e.target.value)}
					className="rounded-md border bg-background px-3 py-1.5 text-sm"
				>
					<option value="">{t('allYears')}</option>
					{availableYears.map((y) => (
						<option key={y} value={String(y)}>
							{y}
						</option>
					))}
				</select>

				{/* Source filter */}
				<select
					value={currentSource}
					onChange={(e) => updateParam('source', e.target.value)}
					className="rounded-md border bg-background px-3 py-1.5 text-sm"
				>
					<option value="">{t('allSources')}</option>
					{SOURCES.map((s) => {
						const Icon = sourceIcons[s] ?? Globe
						void Icon // icons not rendered in <select>
						return (
							<option key={s} value={s}>
								{t(`source${s.charAt(0).toUpperCase()}${s.slice(1)}` as 'sourceWeb')}
							</option>
						)
					})}
				</select>

				{/* Group-by toggle */}
				<div className="ms-auto flex items-center gap-1">
					<Layers className="size-4 text-muted-foreground" />
					<select
						value={currentGroupBy}
						onChange={(e) => updateParam('groupBy', e.target.value)}
						className="rounded-md border bg-background px-3 py-1.5 text-sm"
					>
						<option value="none">{t('groupByNone')}</option>
						<option value="year">{t('groupByYear')}</option>
					</select>
				</div>
			</div>

			{isPending && (
				<div className="h-0.5 w-full animate-pulse rounded bg-primary/30" />
			)}
		</div>
	)
}

export { FORM_TYPES, SOURCES, sourceIcons }

'use client'

import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react'
import { type ComponentProps, useCallback, useMemo, useState } from 'react'

import { cn } from '@/lib/utils'

export type SortDirection = 'asc' | 'desc'

export type ColumnDef<T> = {
	key: string
	header: string
	accessorFn?: (row: T) => unknown
	cell?: (row: T) => React.ReactNode
	sortable?: boolean
	className?: string
}

type SortState = {
	key: string
	direction: SortDirection
} | null

type DataTableProps<T> = ComponentProps<'div'> & {
	columns: ColumnDef<T>[]
	data: T[]
	searchable?: boolean
	searchPlaceholder?: string
	searchFn?: (row: T, query: string) => boolean
	onRowClick?: (row: T) => void
	emptyMessage?: string
	getRowKey?: (row: T, index: number) => string
}

function getValue<T>(row: T, col: ColumnDef<T>): unknown {
	if (col.accessorFn) return col.accessorFn(row)
	return (row as Record<string, unknown>)[col.key]
}

function defaultSearch<T>(row: T, query: string, columns: ColumnDef<T>[]): boolean {
	const lower = query.toLowerCase()
	return columns.some((col) => {
		const val = getValue(row, col)
		return val != null && String(val).toLowerCase().includes(lower)
	})
}

export function DataTable<T>({
	columns,
	data,
	searchable = false,
	searchPlaceholder = 'Search...',
	searchFn,
	onRowClick,
	emptyMessage = 'No data',
	getRowKey,
	className,
	...props
}: DataTableProps<T>) {
	const [sort, setSort] = useState<SortState>(null)
	const [search, setSearch] = useState('')

	const handleSort = useCallback(
		(key: string) => {
			setSort((prev) => {
				if (prev?.key === key) {
					if (prev.direction === 'asc') return { key, direction: 'desc' }
					return null
				}
				return { key, direction: 'asc' }
			})
		},
		[],
	)

	const filtered = useMemo(() => {
		if (!search) return data
		return data.filter((row) =>
			searchFn ? searchFn(row, search) : defaultSearch(row, search, columns),
		)
	}, [data, search, searchFn, columns])

	const sorted = useMemo(() => {
		if (!sort) return filtered
		const col = columns.find((c) => c.key === sort.key)
		if (!col) return filtered
		return [...filtered].sort((a, b) => {
			const aVal = getValue(a, col)
			const bVal = getValue(b, col)
			if (aVal == null && bVal == null) return 0
			if (aVal == null) return 1
			if (bVal == null) return -1
			const cmp = aVal < bVal ? -1 : aVal > bVal ? 1 : 0
			return sort.direction === 'asc' ? cmp : -cmp
		})
	}, [filtered, sort, columns])

	return (
		<div data-slot="data-table" className={cn('flex flex-col gap-3', className)} {...props}>
			{searchable && (
				<div className="relative">
					<Search className="text-muted-foreground absolute start-3 top-1/2 size-4 -translate-y-1/2" />
					<input
						type="text"
						placeholder={searchPlaceholder}
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						className="border-input bg-background text-foreground placeholder:text-muted-foreground h-9 w-full rounded-md border ps-9 pe-3 text-sm shadow-xs outline-none focus-visible:ring-ring/50 focus-visible:ring-[3px]"
					/>
				</div>
			)}

			<div className="overflow-auto rounded-md border">
				<table className="w-full caption-bottom text-sm">
					<thead className="border-b bg-muted/50">
						<tr>
							{columns.map((col) => (
								<th
									key={col.key}
									className={cn(
										'text-muted-foreground h-10 px-3 text-start align-middle font-medium',
										col.sortable && 'cursor-pointer select-none',
										col.className,
									)}
									onClick={col.sortable ? () => handleSort(col.key) : undefined}
								>
									<span className="inline-flex items-center gap-1">
										{col.header}
										{col.sortable && (
											<span className="inline-flex size-4 items-center justify-center">
												{sort?.key === col.key ? (
													sort.direction === 'asc' ? (
														<ArrowUp className="size-3" />
													) : (
														<ArrowDown className="size-3" />
													)
												) : (
													<ArrowUpDown className="size-3 opacity-30" />
												)}
											</span>
										)}
									</span>
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{sorted.length === 0 ? (
							<tr>
								<td
									colSpan={columns.length}
									className="text-muted-foreground h-24 text-center"
								>
									{emptyMessage}
								</td>
							</tr>
						) : (
							sorted.map((row, i) => (
								<tr
									key={getRowKey ? getRowKey(row, i) : i}
									className={cn(
										'border-b transition-colors hover:bg-muted/50',
										onRowClick && 'cursor-pointer',
									)}
									onClick={onRowClick ? () => onRowClick(row) : undefined}
								>
									{columns.map((col) => (
										<td key={col.key} className={cn('p-3 align-middle', col.className)}>
											{col.cell ? col.cell(row) : String(getValue(row, col) ?? '')}
										</td>
									))}
								</tr>
							))
						)}
					</tbody>
				</table>
			</div>
		</div>
	)
}

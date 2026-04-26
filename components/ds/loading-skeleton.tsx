import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

function CardSkeleton() {
	return (
		<div className="flex flex-col gap-3 rounded-lg border p-4">
			<Skeleton className="h-4 w-1/3" />
			<Skeleton className="h-6 w-2/3" />
			<Skeleton className="h-4 w-full" />
		</div>
	)
}

function ListSkeleton() {
	return (
		<div className="flex items-center gap-3 py-3">
			<Skeleton className="size-8 rounded-full" />
			<div className="flex flex-1 flex-col gap-2">
				<Skeleton className="h-4 w-1/2" />
				<Skeleton className="h-3 w-1/3" />
			</div>
			<Skeleton className="h-4 w-16" />
		</div>
	)
}

function ChartSkeleton() {
	return (
		<div className="flex flex-col gap-3">
			<Skeleton className="h-4 w-1/4" />
			<Skeleton className="h-48 w-full rounded-lg" />
		</div>
	)
}

function KpiSkeleton() {
	return (
		<div className="flex flex-col gap-2 rounded-lg border p-4">
			<Skeleton className="h-3 w-1/2" />
			<Skeleton className="h-8 w-2/3" />
		</div>
	)
}

const variantComponents = {
	card: CardSkeleton,
	list: ListSkeleton,
	chart: ChartSkeleton,
	kpi: KpiSkeleton,
} as const

export function LoadingSkeleton({
	variant = 'card',
	count = 1,
	className,
}: {
	variant?: 'card' | 'list' | 'chart' | 'kpi'
	count?: number
	className?: string
}) {
	const Component = variantComponents[variant]

	return (
		<div className={cn('flex flex-col gap-4', className)}>
			{Array.from({ length: count }, (_, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: static skeleton placeholders have no identity
				<Component key={i} />
			))}
		</div>
	)
}

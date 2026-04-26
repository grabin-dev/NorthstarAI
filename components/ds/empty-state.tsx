import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function EmptyState({
	icon: Icon,
	title,
	description,
	action,
	children,
	className,
}: {
	icon?: LucideIcon
	title: string
	description: string
	action?: { label: string; onClick: () => void }
	children?: ReactNode
	className?: string
}) {
	return (
		<div
			className={cn('flex flex-col items-center justify-center gap-4 py-12 text-center', className)}
		>
			{Icon && <Icon className="size-12 text-muted-foreground" />}
			<div className="flex flex-col gap-1">
				<h3 className="text-lg font-semibold">{title}</h3>
				<p className="text-sm text-muted-foreground">{description}</p>
			</div>
			{action && <Button onClick={action.onClick}>{action.label}</Button>}
			{children}
		</div>
	)
}

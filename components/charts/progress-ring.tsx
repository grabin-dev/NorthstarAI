'use client'

import type { ComponentProps } from 'react'

import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

type ProgressRingProps = Omit<ComponentProps<'div'>, 'children'> & {
	/** Value between 0 and 100. Pass undefined for loading state. */
	value: number | undefined
	/** Ring diameter in px. */
	size?: number
	/** Ring stroke width in px. */
	strokeWidth?: number
	/** Color of the filled arc. Defaults to chart-1 CSS var. */
	color?: string
	/** Color of the track. Defaults to border CSS var. */
	trackColor?: string
	/** Label shown in the center. Defaults to percentage. */
	label?: string
	/** Secondary text below the label. */
	sublabel?: string
}

export function ProgressRing({
	value,
	size = 120,
	strokeWidth = 10,
	color = 'var(--color-chart-1)',
	trackColor = 'var(--border)',
	label,
	sublabel,
	className,
	...props
}: ProgressRingProps) {
	if (value === undefined) {
		return (
			<div className={cn('flex items-center justify-center', className)} {...props}>
				<Skeleton className="rounded-full" style={{ width: size, height: size }} />
			</div>
		)
	}

	const clamped = Math.max(0, Math.min(100, value))
	const radius = (size - strokeWidth) / 2
	const circumference = 2 * Math.PI * radius
	const offset = circumference - (clamped / 100) * circumference
	const center = size / 2
	const displayLabel = label ?? `${Math.round(clamped)}%`

	return (
		<div
			data-slot="progress-ring"
			className={cn('relative inline-flex items-center justify-center', className)}
			{...props}
		>
			<svg
				width={size}
				height={size}
				viewBox={`0 0 ${size} ${size}`}
				className="-rotate-90"
				aria-hidden="true"
			>
				{/* Track */}
				<circle
					cx={center}
					cy={center}
					r={radius}
					fill="none"
					stroke={trackColor}
					strokeWidth={strokeWidth}
				/>
				{/* Filled arc */}
				<circle
					cx={center}
					cy={center}
					r={radius}
					fill="none"
					stroke={color}
					strokeWidth={strokeWidth}
					strokeLinecap="round"
					strokeDasharray={circumference}
					strokeDashoffset={offset}
					className="transition-[stroke-dashoffset] duration-500 ease-out"
				/>
			</svg>
			<div className="absolute inset-0 flex flex-col items-center justify-center">
				<span className="text-foreground text-lg font-semibold leading-none">
					{displayLabel}
				</span>
				{sublabel && (
					<span className="text-muted-foreground mt-0.5 text-xs">{sublabel}</span>
				)}
			</div>
		</div>
	)
}

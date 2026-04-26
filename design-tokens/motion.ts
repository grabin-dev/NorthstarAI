export const duration = {
	fast: '150ms',
	normal: '250ms',
	slow: '350ms',
} as const

export const easing = {
	default: 'cubic-bezier(0.4, 0, 0.2, 1)',
	in: 'cubic-bezier(0.4, 0, 1, 1)',
	out: 'cubic-bezier(0, 0, 0.2, 1)',
	bounce: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
} as const

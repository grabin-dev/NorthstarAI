'use client'

import { useEffect, useState } from 'react'

/**
 * Fetches unread alert count and renders a badge.
 * Polls every 60 seconds.
 */
export function AlertBadge() {
	const [count, setCount] = useState(0)

	useEffect(() => {
		let cancelled = false

		async function fetchCount() {
			try {
				const res = await fetch('/api/alerts/count')
				if (!res.ok) return
				const data = await res.json()
				if (!cancelled) setCount(data.unreadCount ?? 0)
			} catch {
				// silently ignore
			}
		}

		fetchCount()
		const interval = setInterval(fetchCount, 60_000)
		return () => {
			cancelled = true
			clearInterval(interval)
		}
	}, [])

	if (count <= 0) return null

	return (
		<span className="absolute -top-1 -end-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
			{count > 99 ? '99+' : count}
		</span>
	)
}

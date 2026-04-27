import { NextResponse } from 'next/server'

import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'

/**
 * GET /api/alerts/count — returns { unreadCount } for sidebar badge.
 * Lightweight endpoint polled by the app shell.
 */
export async function GET() {
	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) {
		return NextResponse.json({ unreadCount: 0 })
	}

	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) {
		return NextResponse.json({ unreadCount: 0 })
	}

	const unreadCount = await container.alertService.countUnread(user.id)
	return NextResponse.json({ unreadCount })
}

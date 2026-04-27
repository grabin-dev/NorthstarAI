import { NextResponse } from 'next/server'

import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'

/**
 * GET /api/alerts — returns { alerts, unreadCount } for the authenticated user.
 */
export async function GET() {
	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) {
		return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
	}

	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) {
		return NextResponse.json({ error: 'User not found' }, { status: 404 })
	}

	const [alerts, unreadCount] = await Promise.all([
		container.alertService.listAlerts(user.id),
		container.alertService.countUnread(user.id),
	])

	return NextResponse.json({ alerts, unreadCount })
}

/**
 * PATCH /api/alerts — { action: 'markRead' | 'dismiss', alertId: string }
 */
export async function PATCH(req: Request) {
	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) {
		return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
	}

	const body = (await req.json()) as { action?: string; alertId?: string }
	const { action, alertId } = body

	if (!alertId || !action) {
		return NextResponse.json({ error: 'Missing action or alertId' }, { status: 400 })
	}

	const container = getContainer()

	if (action === 'markRead') {
		await container.alertService.markRead(alertId)
	} else if (action === 'dismiss') {
		await container.alertService.dismiss(alertId)
	} else {
		return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
	}

	return NextResponse.json({ ok: true })
}

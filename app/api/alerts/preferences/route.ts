import { NextResponse } from 'next/server'

import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'

/**
 * PUT /api/alerts/preferences — saves alert preferences into user's onboarding_state.alertPreferences
 */
export async function PUT(req: Request) {
	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) {
		return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
	}

	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) {
		return NextResponse.json({ error: 'User not found' }, { status: 404 })
	}

	const body = await req.json()
	const { enabledKinds, channels } = body as {
		enabledKinds?: string[]
		channels?: string[]
	}

	if (!enabledKinds || !channels) {
		return NextResponse.json({ error: 'Missing enabledKinds or channels' }, { status: 400 })
	}

	const updatedState = {
		...user.onboardingState,
		alertPreferences: { enabledKinds, channels },
	}

	await container.identityService.updateOnboardingState(user.id, updatedState)

	return NextResponse.json({ ok: true })
}

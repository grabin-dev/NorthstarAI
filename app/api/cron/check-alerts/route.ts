import { NextResponse } from 'next/server'

import type { Jurisdiction } from '@/lib/contexts/identity/domain/types'
import { getContainer } from '@/lib/shared/container'
import { logger } from '@/lib/shared/telemetry/logger'

export const maxDuration = 120

function isValidCronRequest(req: Request): boolean {
	if (process.env.NODE_ENV !== 'production') {
		return true
	}
	const signature = req.headers.get('x-vercel-cron-signature')
	return typeof signature === 'string' && signature.length > 0
}

export async function GET(req: Request) {
	if (!isValidCronRequest(req)) {
		return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
	}

	logger.info(
		{ cron: 'check-alerts', ts: new Date().toISOString() },
		'Check alerts cron started',
	)

	try {
		const container = getContainer()

		// Get all user IDs that have expected forms
		const userIds = await container.expectedFormRepo.listAllUsersWithExpected()

		// Also check all users for annual reminders (in case they don't have expected forms yet)
		// For now we use the expected forms user set + a broader list would need a listAllUsers method
		const result = await container.alertService.runDailyCheck(
			userIds,
			async (userId: string): Promise<Jurisdiction> => {
				// Retrieve the user's jurisdiction via the identity service user lookup
				const user = await container.identityService.getUserById(userId)
				return (user?.jurisdiction as Jurisdiction) ?? 'IL'
			},
		)

		logger.info(
			{
				cron: 'check-alerts',
				ts: new Date().toISOString(),
				...result,
			},
			'Check alerts cron completed',
		)

		return NextResponse.json({ ok: true, ...result, ts: new Date().toISOString() })
	} catch (err) {
		logger.error(
			{
				cron: 'check-alerts',
				error: err instanceof Error ? err.message : String(err),
				stack: err instanceof Error ? err.stack : undefined,
			},
			'Check alerts cron failed',
		)
		return NextResponse.json(
			{ error: 'Internal error' },
			{ status: 500 },
		)
	}
}

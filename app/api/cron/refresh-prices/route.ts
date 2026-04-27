import { NextResponse } from 'next/server'

import { logger } from '@/lib/shared/telemetry/logger'

export const maxDuration = 60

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

	logger.info({ cron: 'refresh-prices', ts: new Date().toISOString() }, 'Refresh prices cron started')

	// TODO: Fetch market prices from data provider and update DB
	// e.g. equities, bonds, FX rates, Israeli government bonds (Galil, Shahar)

	logger.info({ cron: 'refresh-prices', ts: new Date().toISOString() }, 'Refresh prices cron completed')

	return NextResponse.json({ ok: true, ts: new Date().toISOString() })
}

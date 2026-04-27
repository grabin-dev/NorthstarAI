import { NextResponse } from 'next/server'

import { logger } from '@/lib/shared/telemetry/logger'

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

	logger.info({ cron: 'health', ts: new Date().toISOString() }, 'Cron heartbeat')

	return NextResponse.json({ ok: true, ts: new Date().toISOString() })
}

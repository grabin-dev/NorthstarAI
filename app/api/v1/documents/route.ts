import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'

import { generateTraceId } from '@/lib/shared/telemetry/trace'
import { errorResponse, okResponse } from '@/lib/shared/types/result'

export async function GET() {
	const requestId = generateTraceId()
	const { userId } = await auth()

	if (!userId) {
		return NextResponse.json(
			errorResponse({ code: 'UNAUTHORIZED', message: 'Authentication required' }, requestId),
			{ status: 401 },
		)
	}

	// TODO: wire to container — fetch documents for userId
	return NextResponse.json(okResponse({ items: [], hasMore: false }, requestId))
}

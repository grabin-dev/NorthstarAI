import { NextResponse } from 'next/server'

import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'
import { generateTraceId } from '@/lib/shared/telemetry/trace'
import { errorResponse, okResponse } from '@/lib/shared/types/result'

export async function GET(req: Request) {
	const requestId = generateTraceId()
	const clerkUserId = await getClerkUserId()

	if (!clerkUserId) {
		return NextResponse.json(
			errorResponse({ code: 'UNAUTHORIZED', message: 'Authentication required' }, requestId),
			{ status: 401 },
		)
	}

	const container = getContainer()

	// Resolve internal user from Clerk ID
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) {
		return NextResponse.json(
			errorResponse({ code: 'NOT_FOUND', message: 'User not found' }, requestId),
			{ status: 404 },
		)
	}

	const url = new URL(req.url)
	const limit = Math.min(Number(url.searchParams.get('limit') ?? '50'), 100)
	const cursor = url.searchParams.get('cursor') ?? undefined

	const docs = await container.docRepo.findByUserId(user.id, { limit: limit + 1, cursor })

	const hasMore = docs.length > limit
	const items = hasMore ? docs.slice(0, limit) : docs

	return NextResponse.json(
		okResponse(
			{
				items: items.map((d) => ({
					id: d.id,
					sha256: d.sha256,
					originalFilename: d.originalFilename,
					mime: d.mime,
					uploadedAt: d.uploadedAt,
					detectedDocType: d.detectedDocType,
					detectedYear: d.detectedYear,
				})),
				hasMore,
				nextCursor: hasMore ? items[items.length - 1]?.id : undefined,
			},
			requestId,
		),
	)
}

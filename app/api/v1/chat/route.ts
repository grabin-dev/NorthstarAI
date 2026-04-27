import { NextResponse } from 'next/server'
import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'
import { rateLimit } from '@/lib/shared/middleware/rate-limit'
import { generateTraceId } from '@/lib/shared/telemetry/trace'
import { errorResponse } from '@/lib/shared/types/result'

export async function POST(req: Request) {
	const requestId = generateTraceId()
	const userId = await getClerkUserId()
	if (!userId) {
		return NextResponse.json(
			errorResponse({ code: 'UNAUTHORIZED', message: 'Authentication required' }, requestId),
			{ status: 401 },
		)
	}

	const rl = await rateLimit(userId, 20, '1 m')
	if (!rl.success) {
		const retryAfterMs = Math.max(0, rl.reset - Date.now())
		return NextResponse.json(
			errorResponse(
				{
					code: 'RATE_LIMITED',
					message: 'Too many requests. Please try again later.',
					retry_after_ms: retryAfterMs,
				},
				requestId,
			),
			{
				status: 429,
				headers: {
					'Retry-After': String(Math.ceil(retryAfterMs / 1000)),
					'X-RateLimit-Limit': String(rl.limit),
					'X-RateLimit-Remaining': String(rl.remaining),
					'X-RateLimit-Reset': String(rl.reset),
				},
			},
		)
	}

	const { messages } = await req.json()
	const last = messages?.[messages.length - 1]
	const message =
		typeof last?.content === 'string'
			? last.content
			: (last?.parts?.map((p: any) => (p.type === 'text' ? p.text : '')).join('') ?? '')

	const container = getContainer()
	const internal = await container.identityService.getUserByClerkId(userId)
	if (!internal) {
		return NextResponse.json(
			errorResponse({ code: 'NOT_FOUND', message: 'User not found' }, requestId),
			{ status: 404 },
		)
	}
	return container.agentService.chat({
		userId: internal.id,
		conversationId: 'web',
		channel: 'web',
		message,
		locale: internal.locale,
	})
}

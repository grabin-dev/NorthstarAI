import { NextResponse } from 'next/server'

import { getClerkUserId } from '@/lib/server/auth'
import { generateTraceId } from '@/lib/shared/telemetry/trace'
import { errorResponse } from '@/lib/shared/types/result'

import { rateLimit } from './rate-limit'

type RouteHandler = (req: Request) => Promise<Response>

/**
 * Wraps a Next.js route handler with sliding-window rate limiting.
 *
 * The Clerk user ID is used as the identifier. Unauthenticated requests
 * fall back to a per-IP bucket (with a tighter "anonymous" prefix).
 */
export function withRateLimit(
	handler: RouteHandler,
	opts: { limit?: number; window?: string } = {},
): RouteHandler {
	return async (req: Request) => {
		const clerkUserId = await getClerkUserId()
		const identifier = clerkUserId ?? (req.headers.get('x-forwarded-for') ?? 'anonymous')

		const result = await rateLimit(identifier, opts.limit, opts.window)

		if (!result.success) {
			const requestId = generateTraceId()
			const retryAfterMs = Math.max(0, result.reset - Date.now())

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
						'X-RateLimit-Limit': String(result.limit),
						'X-RateLimit-Remaining': String(result.remaining),
						'X-RateLimit-Reset': String(result.reset),
					},
				},
			)
		}

		return handler(req)
	}
}

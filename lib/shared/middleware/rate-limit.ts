import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

export type RateLimitResult = {
	success: boolean
	limit: number
	remaining: number
	reset: number
}

const DEV_PASS: RateLimitResult = { success: true, limit: -1, remaining: -1, reset: 0 }

/**
 * Sliding-window rate limiter backed by Upstash Redis.
 *
 * When UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN are not set the
 * check is a no-op so local development is never blocked.
 *
 * @param identifier  Unique key (usually Clerk user ID or IP)
 * @param limit       Max requests in the window (default 60)
 * @param window      Duration string accepted by @upstash/ratelimit (default "1 m")
 */
export async function rateLimit(
	identifier: string,
	limit: number = 60,
	window: string = '1 m',
): Promise<RateLimitResult> {
	const url = process.env.UPSTASH_REDIS_REST_URL
	const token = process.env.UPSTASH_REDIS_REST_TOKEN

	if (!url || !token) {
		return DEV_PASS
	}

	const redis = new Redis({ url, token })
	const limiter = new Ratelimit({
		redis,
		limiter: Ratelimit.slidingWindow(limit, window as Parameters<typeof Ratelimit.slidingWindow>[1]),
		analytics: true,
		prefix: 'finance:rl',
	})

	const result = await limiter.limit(identifier)

	return {
		success: result.success,
		limit: result.limit,
		remaining: result.remaining,
		reset: result.reset,
	}
}

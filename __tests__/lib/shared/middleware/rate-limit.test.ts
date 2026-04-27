import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Mock @upstash/ratelimit before any import that touches it
const mockLimit = vi.fn()
const mockSlidingWindow = vi.fn().mockReturnValue('sliding-window-config')

class MockRatelimit {
	constructor(_opts: unknown) {
		// noop
	}
	limit = mockLimit
	static slidingWindow = mockSlidingWindow
}

vi.mock('@upstash/ratelimit', () => ({
	Ratelimit: MockRatelimit,
}))

vi.mock('@upstash/redis', () => ({
	Redis: class MockRedis {
		constructor(_opts: unknown) {
			// noop
		}
	},
}))

describe('rateLimit', () => {
	const originalEnv = process.env

	beforeEach(() => {
		vi.resetModules()
		process.env = { ...originalEnv }
	})

	afterEach(() => {
		process.env = originalEnv
		vi.restoreAllMocks()
	})

	it('returns success when Upstash env vars are not set', async () => {
		delete process.env.UPSTASH_REDIS_REST_URL
		delete process.env.UPSTASH_REDIS_REST_TOKEN

		const { rateLimit } = await import('@/lib/shared/middleware/rate-limit')
		const result = await rateLimit('user-123')

		expect(result.success).toBe(true)
		expect(result.limit).toBe(-1)
		expect(result.remaining).toBe(-1)
		expect(mockLimit).not.toHaveBeenCalled()
	})

	it('returns success when Upstash allows the request', async () => {
		process.env.UPSTASH_REDIS_REST_URL = 'https://redis.upstash.io'
		process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token'

		mockLimit.mockResolvedValueOnce({
			success: true,
			limit: 60,
			remaining: 59,
			reset: Date.now() + 60_000,
		})

		const { rateLimit } = await import('@/lib/shared/middleware/rate-limit')
		const result = await rateLimit('user-123', 60, '1 m')

		expect(result.success).toBe(true)
		expect(result.limit).toBe(60)
		expect(result.remaining).toBe(59)
		expect(mockLimit).toHaveBeenCalledWith('user-123')
	})

	it('returns failure when rate limited', async () => {
		process.env.UPSTASH_REDIS_REST_URL = 'https://redis.upstash.io'
		process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token'

		const resetTime = Date.now() + 30_000
		mockLimit.mockResolvedValueOnce({
			success: false,
			limit: 20,
			remaining: 0,
			reset: resetTime,
		})

		const { rateLimit } = await import('@/lib/shared/middleware/rate-limit')
		const result = await rateLimit('user-456', 20, '1 m')

		expect(result.success).toBe(false)
		expect(result.limit).toBe(20)
		expect(result.remaining).toBe(0)
		expect(result.reset).toBe(resetTime)
	})

	it('uses default limit and window when not specified', async () => {
		process.env.UPSTASH_REDIS_REST_URL = 'https://redis.upstash.io'
		process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token'

		mockLimit.mockResolvedValueOnce({
			success: true,
			limit: 60,
			remaining: 59,
			reset: Date.now() + 60_000,
		})

		const { rateLimit } = await import('@/lib/shared/middleware/rate-limit')
		await rateLimit('user-789')

		expect(mockSlidingWindow).toHaveBeenCalledWith(60, '1 m')
	})

	it('passes custom limit and window to Upstash', async () => {
		process.env.UPSTASH_REDIS_REST_URL = 'https://redis.upstash.io'
		process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token'

		mockLimit.mockResolvedValueOnce({
			success: true,
			limit: 20,
			remaining: 19,
			reset: Date.now() + 60_000,
		})

		const { rateLimit } = await import('@/lib/shared/middleware/rate-limit')
		await rateLimit('user-chat', 20, '1 m')

		expect(mockSlidingWindow).toHaveBeenCalledWith(20, '1 m')
	})
})

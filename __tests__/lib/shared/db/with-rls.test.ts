import { describe, expect, it, vi } from 'vitest'
import { createRLSWrapper, type RLSClient, type RLSPool } from '@/lib/shared/db/with-rls'

function createMockPool() {
	const mockClient: RLSClient = {
		query: vi.fn().mockResolvedValue(undefined),
		release: vi.fn(),
	}
	const mockPool: RLSPool = {
		connect: vi.fn().mockResolvedValue(mockClient),
	}
	return { mockPool, mockClient }
}

describe('createRLSWrapper', () => {
	it('sets app.user_id before running the callback', async () => {
		const { mockPool, mockClient } = createMockPool()
		const withRLS = createRLSWrapper(mockPool)

		const result = await withRLS('user-123', async () => 'ok')

		expect(mockClient.query).toHaveBeenCalledWith("SELECT set_config('app.user_id', $1, true)", [
			'user-123',
		])
		expect(result).toBe('ok')
		expect(mockClient.release).toHaveBeenCalled()
	})

	it('releases the connection even on error', async () => {
		const { mockPool, mockClient } = createMockPool()
		const withRLS = createRLSWrapper(mockPool)

		await expect(
			withRLS('user-456', async () => {
				throw new Error('boom')
			}),
		).rejects.toThrow('boom')

		expect(mockClient.release).toHaveBeenCalled()
	})
})

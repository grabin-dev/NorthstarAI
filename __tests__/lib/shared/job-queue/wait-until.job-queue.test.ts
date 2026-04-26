import { describe, expect, it, vi } from 'vitest'
import type { Job } from '@/lib/shared/job-queue/types'
import { WaitUntilJobQueue } from '@/lib/shared/job-queue/wait-until.job-queue'

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe('WaitUntilJobQueue', () => {
	it('enqueues and executes a job', async () => {
		const executor = vi.fn().mockResolvedValue(undefined)
		const queue = new WaitUntilJobQueue(executor)

		const job: Job = { kind: 'test', payload: { x: 1 } }
		const ref = await queue.enqueue(job)

		expect(ref.id).toBeDefined()

		await delay(10)

		expect(executor).toHaveBeenCalledOnce()
		expect(executor).toHaveBeenCalledWith(job)
	})

	it('tracks job status through to completed', async () => {
		const executor = vi.fn().mockResolvedValue(undefined)
		const queue = new WaitUntilJobQueue(executor)

		const ref = await queue.enqueue({ kind: 'test', payload: {} })

		await delay(10)

		const status = await queue.status(ref)
		expect(status.state).toBe('completed')
		expect(status.finishedAt).toBeInstanceOf(Date)
	})

	it('records failed jobs', async () => {
		const executor = vi.fn().mockRejectedValue(new Error('boom'))
		const queue = new WaitUntilJobQueue(executor)

		const ref = await queue.enqueue({ kind: 'test', payload: {} })

		await delay(10)

		const status = await queue.status(ref)
		expect(status.state).toBe('failed')
		expect(status.error).toBe('boom')
	})
})

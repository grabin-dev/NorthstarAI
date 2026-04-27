import { describe, expect, it, vi } from 'vitest'
import { buildJobExecutor } from '@/lib/shared/job-queue/executor'

describe('buildJobExecutor', () => {
	it('routes by job.kind', async () => {
		const onExtract = vi.fn().mockResolvedValue(undefined)
		const exec = buildJobExecutor({ 'extract-document': onExtract })
		await exec({ kind: 'extract-document', payload: { documentId: 'd', userId: 'u' } })
		expect(onExtract).toHaveBeenCalledWith({ documentId: 'd', userId: 'u' })
	})

	it('throws on unknown kind', async () => {
		const exec = buildJobExecutor({})
		await expect(exec({ kind: 'mystery', payload: {} })).rejects.toThrow(/no handler/i)
	})
})

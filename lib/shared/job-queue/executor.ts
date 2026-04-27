import type { Job, JobExecutor } from './types'

export type Handlers = Record<string, (payload: any) => Promise<void>>

export function buildJobExecutor(handlers: Handlers): JobExecutor {
	return async (job: Job) => {
		const handler = handlers[job.kind]
		if (!handler) throw new Error(`no handler for job kind: ${job.kind}`)
		await handler(job.payload)
	}
}

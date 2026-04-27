import { newId } from '@/lib/shared/types/identifiers'
import type { IJobQueue, Job, JobExecutor, JobOpts, JobRef, JobStatus } from './types'

export class WaitUntilJobQueue implements IJobQueue {
	private statuses = new Map<string, JobStatus>()
	private executor: JobExecutor

	constructor(executor: JobExecutor) {
		this.executor = executor
	}

	async enqueue(job: Job, opts?: JobOpts): Promise<JobRef> {
		const id = newId()
		const ref: JobRef = { id }

		this.statuses.set(id, { state: 'pending' })

		const run = async () => {
			const startedAt = new Date()
			this.statuses.set(id, { state: 'running', startedAt })
			try {
				await this.executor(job)
				this.statuses.set(id, {
					state: 'completed',
					startedAt,
					finishedAt: new Date(),
				})
			} catch (err) {
				this.statuses.set(id, {
					state: 'failed',
					startedAt,
					finishedAt: new Date(),
					error: err instanceof Error ? err.message : String(err),
				})
			}
		}

		if (opts?.delayMs) {
			void setTimeout(() => {
				void run()
			}, opts.delayMs)
		} else {
			// Await the work inline so it survives Next.js request-scope
			// teardown in dev. In a Vercel deployment we'd swap this implementation
			// for one that calls platform `waitUntil()`, which keeps the function
			// alive after the response is sent — same semantic, different runtime.
			await run()
		}

		return ref
	}

	async status(ref: JobRef): Promise<JobStatus> {
		return this.statuses.get(ref.id) ?? { state: 'pending' }
	}
}

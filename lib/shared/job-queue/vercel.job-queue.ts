import { newId } from '@/lib/shared/types/identifiers'
import type { IJobQueue, Job, JobOpts, JobRef, JobStatus } from './types'
import { logger } from '../telemetry/logger'

/**
 * Vercel-optimized job queue that self-invokes an internal API route
 * for each job, giving it its own isolated function lifetime (up to 300s).
 */
export class VercelJobQueue implements IJobQueue {
	private statuses = new Map<string, JobStatus>()

	async enqueue(job: Job, _opts?: JobOpts): Promise<JobRef> {
		const id = newId()
		this.statuses.set(id, { state: 'pending' })

		const baseUrl = process.env.VERCEL_URL
			? `https://${process.env.VERCEL_URL}`
			: (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000')

		fetch(`${baseUrl}/api/internal/extract`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'x-internal-secret': process.env.INTERNAL_API_SECRET ?? '',
			},
			body: JSON.stringify({ jobId: id, ...job }),
		}).catch((err) => {
			logger.error({ jobId: id, error: String(err) }, 'vercel-job-queue: self-invoke failed')
		})

		return { id }
	}

	async status(ref: JobRef): Promise<JobStatus> {
		return this.statuses.get(ref.id) ?? { state: 'pending' }
	}
}

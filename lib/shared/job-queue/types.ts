export type Job<K extends string = string, P = unknown> = {
	kind: K
	payload: P
}

export type JobRef = { id: string }

export type JobStatus = {
	state: 'pending' | 'running' | 'completed' | 'failed'
	error?: string
	startedAt?: Date
	finishedAt?: Date
}

export type JobOpts = { delayMs?: number }

export type JobExecutor = (job: Job) => Promise<void>

export interface IJobQueue {
	enqueue(job: Job, opts?: JobOpts): Promise<JobRef>
	status(ref: JobRef): Promise<JobStatus>
}

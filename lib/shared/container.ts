import { IdentityService } from '../contexts/identity/services/identity.service'
import { S3CompatBlobClient, VercelBlobClient } from './clients/blob.client'
import type { IBlobClient, ILLMClient, IMemoryClient } from './clients/interfaces'
import { LiteLLMClient } from './clients/llm.client'
import { Mem0CloudClient, Mem0SelfhostClient } from './clients/memory.client'
import { getEnv } from './env'
import { InMemoryEventBus } from './event-bus/in-memory.event-bus'
import type { IEventBus } from './event-bus/types'
import type { IJobQueue } from './job-queue/types'
import { WaitUntilJobQueue } from './job-queue/wait-until.job-queue'
import { logger } from './telemetry/logger'

export type Container = {
	env: ReturnType<typeof getEnv>
	eventBus: IEventBus
	jobQueue: IJobQueue
	blob: IBlobClient
	llm: ILLMClient
	memory: IMemoryClient
	identityService: IdentityService
}

let _container: Container | undefined

export function getContainer(): Container {
	if (_container) return _container

	const env = getEnv()
	const eventBus = new InMemoryEventBus()

	const jobQueue = new WaitUntilJobQueue(async (job) => {
		logger.info({ jobKind: job.kind }, 'Executing job')
	})

	const blob: IBlobClient =
		env.BLOB_DRIVER === 'vercel'
			? new VercelBlobClient()
			: new S3CompatBlobClient({
					endpoint: env.S3_ENDPOINT!,
					accessKeyId: env.S3_ACCESS_KEY_ID!,
					secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
					bucket: env.S3_BUCKET,
				})

	const llm: ILLMClient = new LiteLLMClient(env.LITELLM_BASE_URL, env.LITELLM_API_KEY)

	const memory: IMemoryClient =
		env.MEMORY_DRIVER === 'mem0_cloud'
			? new Mem0CloudClient(env.MEM0_API_KEY!)
			: new Mem0SelfhostClient(env.MEM0_BASE_URL!)

	// Identity context — uses stub repos until DB wired in Phase 1
	const identityService = new IdentityService({
		userRepo: {} as any,
		householdRepo: {} as any,
	})

	_container = { env, eventBus, jobQueue, blob, llm, memory, identityService }
	return _container
}

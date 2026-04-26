import { DrizzleAccountRepository } from '../contexts/finance/repositories/account.repository.drizzle'
import { DrizzleIncomeRepository } from '../contexts/finance/repositories/income.repository.drizzle'
import { DrizzleTaxRepository } from '../contexts/finance/repositories/tax.repository.drizzle'
import { FinanceService } from '../contexts/finance/services/finance.service'
import { DrizzleHouseholdRepository } from '../contexts/identity/repositories/household.repository.drizzle'
import { DrizzleUserRepository } from '../contexts/identity/repositories/user.repository.drizzle'
import { IdentityService } from '../contexts/identity/services/identity.service'
import { registerForm106 } from '../contexts/ingestion/extractors/form-106/extractor'
import { getExtractor, getExtractorHints } from '../contexts/ingestion/extractors/registry'
import type { IDocumentRepository } from '../contexts/ingestion/repositories/document.repository'
import { DrizzleDocumentRepository } from '../contexts/ingestion/repositories/document.repository.drizzle'
import { ClassificationService } from '../contexts/ingestion/services/classification.service'
import { ExtractionService } from '../contexts/ingestion/services/extraction.service'
import { LiquidityCalculatorV0 } from '../contexts/planning/calculators/liquidity.calculator'
import { S3CompatBlobClient, VercelBlobClient } from './clients/blob.client'
import type { IBlobClient, ILLMClient, IMemoryClient } from './clients/interfaces'
import { LiteLLMClient } from './clients/llm.client'
import { Mem0CloudClient, Mem0SelfhostClient } from './clients/memory.client'
import { getDrizzle } from './db/client'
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
	docRepo: IDocumentRepository
	identityService: IdentityService
	classificationService: ClassificationService
	extractionService: ExtractionService
	financeService: FinanceService
	liquidityCalculator: LiquidityCalculatorV0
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

	// Database
	const db = getDrizzle(env.DATABASE_URL)

	// Identity context
	const userRepo = new DrizzleUserRepository(db)
	const householdRepo = new DrizzleHouseholdRepository(db)
	const identityService = new IdentityService({ userRepo, householdRepo })

	// Ingestion context
	registerForm106(llm)

	const classificationService = new ClassificationService(llm, getExtractorHints())

	const docRepo = new DrizzleDocumentRepository(db)
	const extractionService = new ExtractionService(
		classificationService,
		docRepo,
		getExtractor,
		async (_blobUrl: string) => '',
		async () => {},
		async () => {},
	)

	// Finance context
	const incomeRepo = new DrizzleIncomeRepository(db)
	const taxRepo = new DrizzleTaxRepository(db)
	const accountRepo = new DrizzleAccountRepository(db)
	const financeService = new FinanceService({ incomeRepo, taxRepo, accountRepo })

	// Planning context
	const liquidityCalculator = new LiquidityCalculatorV0()

	_container = {
		env,
		eventBus,
		jobQueue,
		blob,
		llm,
		memory,
		docRepo,
		identityService,
		classificationService,
		extractionService,
		financeService,
		liquidityCalculator,
	}
	return _container
}

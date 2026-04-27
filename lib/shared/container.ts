import { AgentService } from '../contexts/agent/services/agent.service'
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
import { DrizzleExtractionBacklogRepository } from '../contexts/ingestion/repositories/extraction-backlog.repository.drizzle'
import { DrizzleExtractionVersionRepository } from '../contexts/ingestion/repositories/extraction-version.repository.drizzle'
import { ClassificationService } from '../contexts/ingestion/services/classification.service'
import { ExtractionService } from '../contexts/ingestion/services/extraction.service'
import { LiquidityCalculatorV0 } from '../contexts/planning/calculators/liquidity.calculator'
import { S3CompatBlobClient, VercelBlobClient } from './clients/blob.client'
import type { IBlobClient, ILLMClient, IMemoryClient } from './clients/interfaces'
import { LiteLLMClient } from './clients/llm.client'
import { getLiteLLMProvider } from './clients/llm-ai-sdk'
import { Mem0CloudClient, Mem0SelfhostClient } from './clients/memory.client'
import { PdfParseClient } from './clients/pdf.client'
import { getDrizzle } from './db/client'
import { getEnv } from './env'
import { InMemoryEventBus } from './event-bus/in-memory.event-bus'
import type { IEventBus } from './event-bus/types'
import { buildJobExecutor } from './job-queue/executor'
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
	agentService: AgentService
}

let _container: Container | undefined

export function getContainer(): Container {
	if (_container) return _container

	const env = getEnv()
	const eventBus = new InMemoryEventBus()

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

	const pdfClient = new PdfParseClient()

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
	const extractionVersionRepo = new DrizzleExtractionVersionRepository(db)
	const extractionBacklogRepo = new DrizzleExtractionBacklogRepository(db)

	// Finance context
	const incomeRepo = new DrizzleIncomeRepository(db)
	const taxRepo = new DrizzleTaxRepository(db)
	const accountRepo = new DrizzleAccountRepository(db)
	const financeService = new FinanceService({ incomeRepo, taxRepo, accountRepo })

	const extractionService = new ExtractionService(
		classificationService,
		docRepo,
		getExtractor,
		// extractText: download from blob, parse PDF
		async (blobUrl: string) => {
			const key = blobUrl.replace(/^minio:\/\//, '').replace(/^https?:\/\/[^/]+\/[^/]+\//, '')
			const buf = await blob.download(key)
			return pdfClient.extractText(buf)
		},
		// onExtractionCompleted: write extraction_versions, then store by extractor key
		async (documentId, extractorKey, result) => {
			const v = await extractionVersionRepo.create({
				documentId,
				extractorKey,
				extractorVersion: '1',
				modelUsed: process.env.LLM_MODEL_EXTRACTOR ?? null,
				status: result.status as 'ok' | 'partial' | 'needs_review' | 'failed',
				// jsonb columns can't store bigints — round-trip through a JSON string with a
				// bigint serialiser so values land as decimal strings (still queryable as text).
				rawOutputJson:
					'data' in result
						? JSON.parse(
								JSON.stringify(result.data, (_k, v) => (typeof v === 'bigint' ? v.toString() : v)),
							)
						: null,
				confidenceScore: 'confidence' in result ? result.confidence : null,
			})
			if (extractorKey === 'form_106' && result.status === 'ok') {
				const doc = await docRepo.findById(documentId)
				if (!doc) return
				await financeService.storeForm106Extraction({
					userId: doc.userId,
					documentId,
					extractionVersionId: v.id,
					data: (result as any).data,
				})
			}
		},
		// onBacklogCreated: insert into extraction_backlog
		async (documentId, reason) => {
			const doc = await docRepo.findById(documentId)
			if (!doc) return
			await extractionBacklogRepo.create({
				userId: doc.userId,
				documentId,
				sha256: doc.sha256,
				suggestedFormKey: null,
				classifierOutput: { reason },
				textExcerptRedacted: '',
				userDescription: null,
			})
		},
	)

	// Job queue (must come after extractionService)
	const jobQueue: IJobQueue = new WaitUntilJobQueue(
		buildJobExecutor({
			'extract-document': async (payload: {
				documentId: string
				userId: string
				hint?: string
			}) => {
				logger.info({ kind: 'extract-document', documentId: payload.documentId }, 'job:start')
				try {
					const result = await extractionService.processDocument(
						payload.documentId,
						payload.userId,
						payload.hint,
					)
					logger.info(
						{
							documentId: payload.documentId,
							status: result.status,
							extractorKey: 'extractorKey' in result ? result.extractorKey : undefined,
							reason: 'reason' in result ? result.reason : undefined,
						},
						'job:complete',
					)
				} catch (err) {
					logger.error(
						{
							documentId: payload.documentId,
							error: err instanceof Error ? err.message : String(err),
							stack: err instanceof Error ? err.stack : undefined,
						},
						'job:error',
					)
					throw err
				}
			},
		}),
	)

	// Planning context
	const liquidityCalculator = new LiquidityCalculatorV0()

	// Agent context — use .chat() (chat-completions API). The default callable
	// targets the Responses API which NVIDIA Inference Hub doesn't expose.
	const llmModel = getLiteLLMProvider().chat(env.LLM_MODEL_PLANNER)
	const agentService = new AgentService({ docRepo, incomeRepo, model: llmModel })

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
		agentService,
	}
	return _container
}

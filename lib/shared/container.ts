import { DrizzleConversationRepository } from '../contexts/agent/repositories/conversation.repository.drizzle'
import { AgentService } from '../contexts/agent/services/agent.service'
import { DrizzleAccountRepository } from '../contexts/finance/repositories/account.repository.drizzle'
import type { IEquityRepository } from '../contexts/finance/repositories/equity.repository'
import { DrizzleEquityRepository } from '../contexts/finance/repositories/equity.repository.drizzle'
import { DrizzleFinancialEventRepository } from '../contexts/finance/repositories/financial-event.repository.drizzle'
import { FinanceService } from '../contexts/finance/services/finance.service'
import { DrizzleHouseholdRepository } from '../contexts/identity/repositories/household.repository.drizzle'
import { DrizzleUserRepository } from '../contexts/identity/repositories/user.repository.drizzle'
import { IdentityService } from '../contexts/identity/services/identity.service'
import { LLMExtractor } from '../contexts/ingestion/extractors/llm-extractor'
import { registerExtractor, getExtractor, getExtractorHints } from '../contexts/ingestion/extractors/registry'
import { registerEquityYearEndSummary } from '../contexts/ingestion/extractors/equity-year-end-summary/extractor'
import { form106Definition } from '../contexts/ingestion/form-types/IL/form-106/definition'
import { schwabHoldingsDefinition } from '../contexts/ingestion/form-types/IL/schwab-holdings/definition'
import { trusteeStatementDefinition } from '../contexts/ingestion/form-types/IL/trustee-statement/definition'
import {
	registerFormType,
	getFormType,
	getAllFormTypes,
} from '../contexts/ingestion/form-types/registry'
import type { IDocumentRepository } from '../contexts/ingestion/repositories/document.repository'
import { DrizzleDocumentRepository } from '../contexts/ingestion/repositories/document.repository.drizzle'
import type { IExtractionBacklogRepository } from '../contexts/ingestion/repositories/extraction-backlog.repository'
import { DrizzleExtractionBacklogRepository } from '../contexts/ingestion/repositories/extraction-backlog.repository.drizzle'
import type { IExtractionVersionRepository } from '../contexts/ingestion/repositories/extraction-version.repository'
import { DrizzleExtractionVersionRepository } from '../contexts/ingestion/repositories/extraction-version.repository.drizzle'
import { ClassificationService } from '../contexts/ingestion/services/classification.service'
import { ExtractionService } from '../contexts/ingestion/services/extraction.service'
import { DrizzleAlertRepository } from '../contexts/notification/repositories/alert.repository.drizzle'
import type { IAlertRepository } from '../contexts/notification/repositories/alert.repository'
import { DrizzleExpectedFormRepository } from '../contexts/notification/repositories/expected-form.repository.drizzle'
import { AlertService } from '../contexts/notification/services/alert.service'
import { OnboardingService } from '../contexts/onboarding/services/onboarding.service'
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
import { VercelJobQueue } from './job-queue/vercel.job-queue'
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
	equityRepo: IEquityRepository
	extractionBacklogRepo: IExtractionBacklogRepository
	extractionVersionRepo: IExtractionVersionRepository
	identityService: IdentityService
	classificationService: ClassificationService
	extractionService: ExtractionService
	financeService: FinanceService
	liquidityCalculator: LiquidityCalculatorV0
	agentService: AgentService
	onboardingService: OnboardingService
	alertRepo: IAlertRepository
	expectedFormRepo: DrizzleExpectedFormRepository
	alertService: AlertService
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

	// Register form types (generic pipeline)
	registerFormType(form106Definition)
	registerFormType(schwabHoldingsDefinition)
	registerFormType(trusteeStatementDefinition)

	// Build generic LLM extractors from all registered form type definitions
	for (const def of getAllFormTypes()) {
		registerExtractor(new LLMExtractor(def, llm))
	}

	// Legacy extractors that write to asset tables (not financial_events)
	registerEquityYearEndSummary(llm)

	// All extractors (generic LLMExtractors + legacy) are in the extractor registry
	const classificationService = new ClassificationService(llm, getExtractorHints())

	const docRepo = new DrizzleDocumentRepository(db)
	const extractionVersionRepo = new DrizzleExtractionVersionRepository(db)
	const extractionBacklogRepo = new DrizzleExtractionBacklogRepository(db)

	// Finance context
	const financialEventRepo = new DrizzleFinancialEventRepository(db)
	const accountRepo = new DrizzleAccountRepository(db)
	const equityRepo: IEquityRepository = new DrizzleEquityRepository(db)
	const financeService = new FinanceService({ financialEventRepo, accountRepo, equityRepo })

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
		// onExtractionCompleted: write extraction_versions, then generic event mapping
		async (documentId, extractorKey, result) => {
			const v = await extractionVersionRepo.create({
				documentId,
				extractorKey,
				extractorVersion: '1',
				modelUsed: process.env.LLM_MODEL_EXTRACTOR ?? null,
				status: result.status as 'ok' | 'partial' | 'needs_review' | 'failed',
				rawOutputJson:
					'data' in result
						? JSON.parse(
								JSON.stringify(result.data, (_k, v) =>
									typeof v === 'bigint' ? v.toString() : v,
								),
							)
						: null,
				confidenceScore: 'confidence' in result ? result.confidence : null,
			})

			// Generic: look up form type, call toEvents(), store in financial_events
			const formType = getFormType(extractorKey)
			if (formType && (result.status === 'ok' || result.status === 'partial')) {
				const doc = await docRepo.findById(documentId)
				if (!doc) return
				const events = formType.toEvents((result as any).data, {
					userId: doc.userId,
					documentId,
					extractionVersionId: v.id,
					jurisdiction: formType.jurisdiction,
				})
				if (events.length > 0) {
					await financialEventRepo.createMany(
						events.map((e) => ({
							...e,
							userId: doc.userId,
							documentId,
							extractionVersionId: v.id,
							jurisdiction: formType.jurisdiction,
							schemaKey: formType.key,
						})),
					)
				}
			}

			// Legacy: equity extractors write to asset tables
			if (extractorKey === 'equity_year_end_summary' && result.status === 'ok') {
				const doc = await docRepo.findById(documentId)
				if (!doc) return
				await financeService.storeEquityYearEndExtraction({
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

	// Job queue — Vercel uses self-invoke for isolated function lifetime;
	// devcontainer uses in-process executor.
	const jobQueue: IJobQueue = process.env.VERCEL
		? new VercelJobQueue()
		: new WaitUntilJobQueue(
				buildJobExecutor({
					'extract-document': async (payload: {
						documentId: string
						userId: string
						hint?: string
					}) => {
						logger.info(
							{ kind: 'extract-document', documentId: payload.documentId },
							'job:start',
						)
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

	// Notification context
	const alertRepo = new DrizzleAlertRepository(db)
	const expectedFormRepo = new DrizzleExpectedFormRepository(db)
	const alertService = new AlertService(alertRepo, expectedFormRepo, docRepo)

	// Onboarding context
	const onboardingService = new OnboardingService({
		identityService,
		docRepo,
		expectedFormRepo,
	})

	// Agent context
	const conversationRepo = new DrizzleConversationRepository(db)
	const llmModel = getLiteLLMProvider().chat(env.LLM_MODEL_PLANNER)
	const agentService = new AgentService({ conversationRepo, docRepo, financialEventRepo, memoryClient: memory, model: llmModel })

	_container = {
		env,
		eventBus,
		jobQueue,
		blob,
		llm,
		memory,
		docRepo,
		equityRepo,
		extractionBacklogRepo,
		extractionVersionRepo,
		identityService,
		classificationService,
		extractionService,
		financeService,
		liquidityCalculator,
		agentService,
		onboardingService,
		alertRepo,
		expectedFormRepo,
		alertService,
	}
	return _container
}

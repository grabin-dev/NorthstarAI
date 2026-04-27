import type { IAccountRepository } from '../repositories/account.repository'
import type { IEquityRepository } from '../repositories/equity.repository'
import type { IFinancialEventRepository } from '../repositories/financial-event.repository'

type EquityVestEvent = {
	vestDate: string
	sharesVested: bigint
	fmvAtVestMinor?: bigint | undefined
}
type EquityGrant = {
	grantIdExternal: string
	grantDate: string
	instrument: string
	totalShares: bigint
	taxTrack: '102_cg' | '102_ordinary' | '3i' | 'unknown'
	vestEvents: EquityVestEvent[]
}
type EquityYearEndSummaryData = {
	asOfDate: string
	taxYear: number
	broker: string
	currency: string
	grants: EquityGrant[]
}
type StoreEquityYearEndInput = {
	userId: string
	documentId: string
	extractionVersionId: string
	data: EquityYearEndSummaryData
}

export class FinanceService {
	private readonly financialEventRepo: IFinancialEventRepository
	private readonly accountRepo: IAccountRepository
	private readonly equityRepo: IEquityRepository | undefined

	constructor(deps: {
		financialEventRepo: IFinancialEventRepository
		accountRepo: IAccountRepository
		equityRepo?: IEquityRepository
	}) {
		this.financialEventRepo = deps.financialEventRepo
		this.accountRepo = deps.accountRepo
		this.equityRepo = deps.equityRepo
	}

	async getIncomeByYear(userId: string, year: number) {
		return this.financialEventRepo.findByUser(userId, { category: 'income', year })
	}

	async getTaxSummary(userId: string, year: number) {
		return this.financialEventRepo.findByUser(userId, { category: 'tax', year })
	}

	async getAllEventsByYear(userId: string, year: number) {
		return this.financialEventRepo.findByUser(userId, { year })
	}

	/** All income events for a user across years — used by overview's "latest year with data" UX. */
	async getAllIncomeEvents(userId: string) {
		return this.financialEventRepo.findByUser(userId, { category: 'income' })
	}

	/** All tax events for a user across years — used by the taxes page year selector. */
	async getAllTaxEvents(userId: string) {
		return this.financialEventRepo.findByUser(userId, { category: 'tax' })
	}

	/** All financial events linked to a specific document. */
	async getEventsByDocumentId(documentId: string) {
		return this.financialEventRepo.findByDocumentId(documentId)
	}

	async storeEquityYearEndExtraction(input: StoreEquityYearEndInput): Promise<void> {
		if (!this.equityRepo) throw new Error('FinanceService: equityRepo not configured')
		const { userId, documentId, extractionVersionId, data } = input
		for (const grant of data.grants) {
			let stored = await this.equityRepo.findGrantByExternalId(userId, grant.grantIdExternal)
			if (!stored) {
				stored = await this.equityRepo.createGrant({
					userId,
					grantIdExternal: grant.grantIdExternal,
					instrument: grant.instrument,
					grantedAt: grant.grantDate,
					sharesTotal: grant.totalShares,
					taxTrack: grant.taxTrack,
					sourceDocId: documentId,
					extractionVersionId,
				})
			}
			for (const v of grant.vestEvents) {
				await this.equityRepo.createVestingEvent({
					userId,
					grantId: stored.id,
					eventDate: v.vestDate,
					sharesVested: v.sharesVested,
					fmvUsdMinorAtVest: v.fmvAtVestMinor ?? 0n,
					fxIlsAtVest: '0',
					sourceDocId: documentId,
					extractionVersionId,
				})
			}
		}
	}
}

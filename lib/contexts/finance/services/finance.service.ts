import type { CreateIncomeEvent, CreateTaxEvent } from '../domain/types'
import type { IAccountRepository } from '../repositories/account.repository'
import type { IIncomeRepository } from '../repositories/income.repository'
import type { ITaxRepository } from '../repositories/tax.repository'

type Form106Data = {
	taxYear: number
	employer: { name: string; taxId: string; employeeId: string }
	income: {
		grossSalary: bigint
		bonuses: bigint
		equityComp102Ordinary: bigint
		equityComp102Cg: bigint
		equityComp3i: bigint
		otherTaxable: bigint
	}
	withholdings: {
		incomeTax: bigint
		bituachLeumiEmployee: bigint
		masBriut: bigint
	}
	pensionContributions: {
		employee: bigint
		employer: bigint
		pitzuimEmployer: bigint
	}
}

type StoreForm106Input = {
	userId: string
	documentId: string
	extractionVersionId: string
	data: Form106Data
}

export class FinanceService {
	private readonly incomeRepo: IIncomeRepository
	private readonly taxRepo: ITaxRepository
	private readonly accountRepo: IAccountRepository

	constructor(deps: {
		incomeRepo: IIncomeRepository
		taxRepo: ITaxRepository
		accountRepo: IAccountRepository
	}) {
		this.incomeRepo = deps.incomeRepo
		this.taxRepo = deps.taxRepo
		this.accountRepo = deps.accountRepo
	}

	async queryIncomeEvents(
		userId: string,
		filters?: { year?: number | undefined; kind?: string | undefined },
	) {
		return this.incomeRepo.findByUser(userId, filters)
	}

	async storeForm106Extraction(input: StoreForm106Input): Promise<void> {
		const { userId, documentId, extractionVersionId, data } = input
		const yearEnd = `${data.taxYear}-12-31`

		const base = {
			userId,
			eventDate: yearEnd,
			currency: 'ILS',
			sourceDocId: documentId,
			extractionVersionId,
		} as const

		const incomeEntries: CreateIncomeEvent[] = [
			{
				...base,
				kind: 'salary',
				amountMinor: data.income.grossSalary,
				employer: data.employer.name,
			},
		]

		if (data.income.bonuses > 0n) {
			incomeEntries.push({
				...base,
				kind: 'bonus',
				amountMinor: data.income.bonuses,
				employer: data.employer.name,
			})
		}

		if (data.income.equityComp102Cg > 0n) {
			incomeEntries.push({
				...base,
				kind: 'rsu_vest_income',
				amountMinor: data.income.equityComp102Cg,
				employer: data.employer.name,
				sourceLabelHe: '102 רווח הון',
			})
		}

		if (data.income.equityComp102Ordinary > 0n) {
			incomeEntries.push({
				...base,
				kind: 'rsu_vest_income',
				amountMinor: data.income.equityComp102Ordinary,
				employer: data.employer.name,
				sourceLabelHe: '102 הכנסת עבודה',
			})
		}

		if (data.income.equityComp3i > 0n) {
			incomeEntries.push({
				...base,
				kind: 'rsu_vest_income',
				amountMinor: data.income.equityComp3i,
				employer: data.employer.name,
				sourceLabelHe: '3(ט)',
			})
		}

		if (data.income.otherTaxable > 0n) {
			incomeEntries.push({
				...base,
				kind: 'other',
				amountMinor: data.income.otherTaxable,
				employer: data.employer.name,
			})
		}

		const taxEntries: CreateTaxEvent[] = [
			{
				...base,
				kind: 'payroll_withholding',
				amountMinor: data.withholdings.incomeTax,
			},
			{
				...base,
				kind: 'national_insurance',
				amountMinor: data.withholdings.bituachLeumiEmployee,
			},
			{
				...base,
				kind: 'health_tax',
				amountMinor: data.withholdings.masBriut,
			},
		]

		await Promise.all(incomeEntries.map((e) => this.incomeRepo.create(e)))
		await Promise.all(taxEntries.map((e) => this.taxRepo.create(e)))
	}
}

import { describe, expect, it, vi } from 'vitest'
import { FinanceService } from '@/lib/contexts/finance/services/finance.service'

describe('FinanceService', () => {
	it('stores Form 106 extraction as income + tax events', async () => {
		const incomeRepo = {
			create: vi.fn().mockResolvedValue({ id: 'inc-1' }),
			findByUser: vi.fn().mockResolvedValue([]),
		}
		const taxRepo = {
			create: vi.fn().mockResolvedValue({ id: 'tax-1' }),
		}
		const accountRepo = {
			findOrCreate: vi.fn().mockResolvedValue({ id: 'acc-1' }),
		}

		const service = new FinanceService({ incomeRepo, taxRepo, accountRepo })

		await service.storeForm106Extraction({
			userId: 'user-123',
			documentId: 'doc-456',
			extractionVersionId: 'ver-789',
			data: {
				taxYear: 2025,
				employer: { name: 'NVIDIA', taxId: '51-456789', employeeId: 'E100' },
				income: {
					grossSalary: 500000_00n,
					bonuses: 50000_00n,
					equityComp102Ordinary: 0n,
					equityComp102Cg: 120000_00n,
					equityComp3i: 0n,
					otherTaxable: 0n,
				},
				withholdings: {
					incomeTax: 180000_00n,
					bituachLeumiEmployee: 25000_00n,
					masBriut: 18000_00n,
				},
				pensionContributions: {
					employee: 30000_00n,
					employer: 36000_00n,
					pitzuimEmployer: 24000_00n,
				},
			},
		})

		// Income events: salary + bonus + equityComp102Cg = 3
		expect(incomeRepo.create).toHaveBeenCalledTimes(3)

		const incomeKinds = incomeRepo.create.mock.calls.map((call) => call[0].kind)
		expect(incomeKinds).toContain('salary')
		expect(incomeKinds).toContain('bonus')
		expect(incomeKinds).toContain('rsu_vest_income')

		// Verify salary entry details
		const salaryCall = incomeRepo.create.mock.calls.find((call) => call[0].kind === 'salary')
		expect(salaryCall?.[0]).toMatchObject({
			userId: 'user-123',
			eventDate: '2025-12-31',
			kind: 'salary',
			amountMinor: 500000_00n,
			currency: 'ILS',
			employer: 'NVIDIA',
			sourceDocId: 'doc-456',
			extractionVersionId: 'ver-789',
		})

		// Tax events: payroll_withholding + national_insurance + health_tax = 3
		expect(taxRepo.create).toHaveBeenCalledTimes(3)

		const taxKinds = taxRepo.create.mock.calls.map((call) => call[0].kind)
		expect(taxKinds).toContain('payroll_withholding')
		expect(taxKinds).toContain('national_insurance')
		expect(taxKinds).toContain('health_tax')

		// Verify withholding entry details
		const withholdingCall = taxRepo.create.mock.calls.find(
			(call) => call[0].kind === 'payroll_withholding',
		)
		expect(withholdingCall?.[0]).toMatchObject({
			userId: 'user-123',
			eventDate: '2025-12-31',
			kind: 'payroll_withholding',
			amountMinor: 180000_00n,
			currency: 'ILS',
			sourceDocId: 'doc-456',
			extractionVersionId: 'ver-789',
		})
	})
})

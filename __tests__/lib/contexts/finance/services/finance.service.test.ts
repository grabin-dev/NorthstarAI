import { describe, expect, it, vi } from 'vitest'
import { FinanceService } from '@/lib/contexts/finance/services/finance.service'

describe('FinanceService', () => {
	it('getIncomeByYear filters by category=income and year', async () => {
		const financialEventRepo = {
			create: vi.fn(),
			createMany: vi.fn(),
			findByUser: vi.fn().mockResolvedValue([
				{
					id: 'e-1',
					category: 'income',
					kind: 'salary',
					amountMinor: 50000000n,
					currency: 'ILS',
					eventDate: '2025-12-31',
				},
			]),
			findByDocumentId: vi.fn().mockResolvedValue([]),
		}
		const accountRepo = { findOrCreate: vi.fn() }

		const service = new FinanceService({ financialEventRepo, accountRepo })
		const result = await service.getIncomeByYear('user-1', 2025)

		expect(financialEventRepo.findByUser).toHaveBeenCalledWith('user-1', {
			category: 'income',
			year: 2025,
		})
		expect(result).toHaveLength(1)
	})

	it('getTaxSummary filters by category=tax and year', async () => {
		const financialEventRepo = {
			create: vi.fn(),
			createMany: vi.fn(),
			findByUser: vi.fn().mockResolvedValue([]),
			findByDocumentId: vi.fn().mockResolvedValue([]),
		}
		const accountRepo = { findOrCreate: vi.fn() }

		const service = new FinanceService({ financialEventRepo, accountRepo })
		await service.getTaxSummary('user-1', 2025)

		expect(financialEventRepo.findByUser).toHaveBeenCalledWith('user-1', {
			category: 'tax',
			year: 2025,
		})
	})
})

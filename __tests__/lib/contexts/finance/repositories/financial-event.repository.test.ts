import { describe, expect, it } from 'vitest'
import { getDrizzle } from '@/lib/shared/db/client'
import { DrizzleFinancialEventRepository } from '@/lib/contexts/finance/repositories/financial-event.repository.drizzle'
import { DrizzleUserRepository } from '@/lib/contexts/identity/repositories/user.repository.drizzle'

const d = process.env.DATABASE_URL ? describe : describe.skip

d('DrizzleFinancialEventRepository', () => {
	it('creates and retrieves financial events with filters', async () => {
		const db = getDrizzle(process.env.DATABASE_URL!)
		const userRepo = new DrizzleUserRepository(db)
		const repo = new DrizzleFinancialEventRepository(db)

		const u = await userRepo.create({
			clerkUserId: `clerk_fe_${Date.now()}`,
			email: `fe_${Date.now()}@dev.local`,
		})

		const { ids } = await repo.createMany([
			{
				userId: u.id,
				jurisdiction: 'IL',
				category: 'income',
				kind: 'salary',
				eventDate: '2025-12-31',
				taxYear: 2025,
				amountMinor: 50000000n,
				currency: 'ILS',
				counterparty: 'NVIDIA',
				schemaKey: 'form_106',
				labelKey: 'income.gross_salary',
			},
			{
				userId: u.id,
				jurisdiction: 'IL',
				category: 'tax',
				kind: 'payroll_withholding',
				eventDate: '2025-12-31',
				taxYear: 2025,
				amountMinor: 18000000n,
				currency: 'ILS',
				schemaKey: 'form_106',
				labelKey: 'tax.income_tax_withheld',
			},
		])

		expect(ids).toHaveLength(2)

		const incomeEvents = await repo.findByUser(u.id, { category: 'income' })
		expect(incomeEvents).toHaveLength(1)
		expect(incomeEvents[0]!.kind).toBe('salary')
		expect(incomeEvents[0]!.amountMinor).toBe(50000000n)

		const taxEvents = await repo.findByUser(u.id, { category: 'tax' })
		expect(taxEvents).toHaveLength(1)

		const byYear = await repo.findByUser(u.id, { year: 2025 })
		expect(byYear).toHaveLength(2)
	})
})

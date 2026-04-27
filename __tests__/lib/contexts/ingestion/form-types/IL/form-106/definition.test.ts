import { describe, expect, it } from 'vitest'
import { form106Definition } from '@/lib/contexts/ingestion/form-types/IL/form-106/definition'

describe('form-106 definition', () => {
	it('has correct metadata', () => {
		expect(form106Definition.key).toBe('form_106')
		expect(form106Definition.jurisdiction).toBe('IL')
		expect(form106Definition.displayName.he).toContain('106')
	})

	it('toEvents produces income + tax events from extraction output', () => {
		const extracted = {
			taxYear: 2025,
			employer: { name: 'NVIDIA Israel', taxId: '513456789', employeeId: 'E100' },
			personal: { idNumber: '123456789', fullName: 'ישראל ישראלי' },
			income: {
				grossSalary: 42130000n,
				bonuses: 5000000n,
				equityComp102Ordinary: 0n,
				equityComp102Cg: 15000000n,
				equityComp3i: 0n,
				otherTaxable: 0n,
			},
			withholdings: {
				incomeTax: 8942000n,
				bituachLeumiEmployee: 1200000n,
				masBriut: 500000n,
			},
			pensionContributions: {
				employee: 2848000n,
				employer: 3200000n,
				pitzuimEmployer: 3500000n,
			},
		}

		const meta = {
			userId: 'u-1',
			documentId: 'd-1',
			extractionVersionId: 'v-1',
			jurisdiction: 'IL' as const,
		}

		const events = form106Definition.toEvents(extracted, meta)

		const incomeEvents = events.filter((e) => e.category === 'income')
		const taxEvents = events.filter((e) => e.category === 'tax')

		expect(incomeEvents.length).toBeGreaterThanOrEqual(2)
		expect(taxEvents).toHaveLength(3)

		const salary = incomeEvents.find((e) => e.kind === 'salary')
		expect(salary).toBeDefined()
		expect(salary!.amountMinor).toBe(42130000n)
		expect(salary!.counterparty).toBe('NVIDIA Israel')
		expect(salary!.eventDate).toBe('2025-12-31')
		expect(salary!.currency).toBe('ILS')

		const payroll = taxEvents.find((e) => e.kind === 'payroll_withholding')
		expect(payroll).toBeDefined()
		expect(payroll!.amountMinor).toBe(8942000n)
	})

	it('filters out zero-amount events', () => {
		const extracted = {
			taxYear: 2025,
			employer: { name: 'Test', taxId: '000', employeeId: 'E1' },
			personal: { idNumber: '000', fullName: 'Test' },
			income: {
				grossSalary: 10000n,
				bonuses: 0n,
				equityComp102Ordinary: 0n,
				equityComp102Cg: 0n,
				equityComp3i: 0n,
				otherTaxable: 0n,
			},
			withholdings: { incomeTax: 2000n, bituachLeumiEmployee: 500n, masBriut: 300n },
			pensionContributions: { employee: 0n, employer: 0n, pitzuimEmployer: 0n },
		}

		const events = form106Definition.toEvents(extracted, {
			userId: 'u',
			documentId: 'd',
			extractionVersionId: 'v',
			jurisdiction: 'IL',
		})

		const incomeEvents = events.filter((e) => e.category === 'income')
		expect(incomeEvents).toHaveLength(1)
		expect(incomeEvents[0]!.kind).toBe('salary')
	})
})

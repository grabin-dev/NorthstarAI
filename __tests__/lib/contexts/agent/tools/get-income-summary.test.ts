import { describe, expect, it, vi } from 'vitest'
import {
	createGetIncomeSummaryTool,
	type FindByUserDep,
	type IncomeSummaryResult,
} from '@/lib/contexts/agent/tools/get-income-summary'

function makeDep(
	events: Array<{
		category: string
		kind: string
		amountMinor: bigint
		currency: string
	}>,
): FindByUserDep {
	return vi.fn().mockResolvedValue(events)
}

describe('createGetIncomeSummaryTool', () => {
	it('returns a valid ToolDefinition', () => {
		const tool = createGetIncomeSummaryTool({ findByUser: makeDep([]) })
		expect(tool.name).toBe('get_income_summary')
		expect(tool.description).toBeTruthy()
		expect(tool.schema).toBeDefined()
		expect(tool.execute).toBeInstanceOf(Function)
	})

	it('summarises income and tax by category+kind', async () => {
		const events = [
			{ category: 'income', kind: 'salary', amountMinor: 500000n, currency: 'ILS' },
			{ category: 'income', kind: 'salary', amountMinor: 500000n, currency: 'ILS' },
			{ category: 'income', kind: 'bonus', amountMinor: 100000n, currency: 'ILS' },
			{ category: 'tax', kind: 'income_tax', amountMinor: 200000n, currency: 'ILS' },
			{ category: 'fee', kind: 'brokerage', amountMinor: 5000n, currency: 'USD' },
		]
		const dep = makeDep(events)
		const tool = createGetIncomeSummaryTool({ findByUser: dep })

		const result = (await tool.execute({ year: 2024 }, { userId: 'u-1' })) as IncomeSummaryResult

		expect(dep).toHaveBeenCalledWith('u-1', { year: 2024 })
		expect(result.year).toBe(2024)
		expect(result.totalIncome).toBe('1100000')
		expect(result.totalTax).toBe('200000')
		expect(result.breakdown).toHaveLength(4)

		const salaryGroup = result.breakdown.find(
			(b) => b.category === 'income' && b.kind === 'salary',
		)
		expect(salaryGroup).toEqual({
			category: 'income',
			kind: 'salary',
			total: '1000000',
			currency: 'ILS',
		})

		const bonusGroup = result.breakdown.find(
			(b) => b.category === 'income' && b.kind === 'bonus',
		)
		expect(bonusGroup).toEqual({
			category: 'income',
			kind: 'bonus',
			total: '100000',
			currency: 'ILS',
		})
	})

	it('returns zeros when no events exist', async () => {
		const dep = makeDep([])
		const tool = createGetIncomeSummaryTool({ findByUser: dep })

		const result = (await tool.execute({ year: 2024 }, { userId: 'u-1' })) as IncomeSummaryResult

		expect(result.totalIncome).toBe('0')
		expect(result.totalTax).toBe('0')
		expect(result.breakdown).toEqual([])
	})

	it('defaults year to current year when not provided', async () => {
		const dep = makeDep([])
		const tool = createGetIncomeSummaryTool({ findByUser: dep })

		const result = (await tool.execute({}, { userId: 'u-1' })) as IncomeSummaryResult

		expect(dep).toHaveBeenCalledWith('u-1', { year: new Date().getFullYear() })
		expect(result.year).toBe(new Date().getFullYear())
	})

	it('groups by currency separately', async () => {
		const events = [
			{ category: 'income', kind: 'salary', amountMinor: 500000n, currency: 'ILS' },
			{ category: 'income', kind: 'salary', amountMinor: 300000n, currency: 'USD' },
		]
		const dep = makeDep(events)
		const tool = createGetIncomeSummaryTool({ findByUser: dep })

		const result = (await tool.execute({ year: 2024 }, { userId: 'u-1' })) as IncomeSummaryResult

		expect(result.breakdown).toHaveLength(2)

		const ilsGroup = result.breakdown.find((b) => b.currency === 'ILS')
		expect(ilsGroup!.total).toBe('500000')

		const usdGroup = result.breakdown.find((b) => b.currency === 'USD')
		expect(usdGroup!.total).toBe('300000')
	})

	it('serialises bigint totals as strings', async () => {
		const events = [
			{ category: 'income', kind: 'salary', amountMinor: 9007199254740993n, currency: 'ILS' },
		]
		const dep = makeDep(events)
		const tool = createGetIncomeSummaryTool({ findByUser: dep })

		const result = (await tool.execute({ year: 2024 }, { userId: 'u-1' })) as IncomeSummaryResult

		expect(result.totalIncome).toBe('9007199254740993')
		expect(result.breakdown[0]!.total).toBe('9007199254740993')
	})

	it('coerces string year to number', async () => {
		const dep = makeDep([])
		const tool = createGetIncomeSummaryTool({ findByUser: dep })

		const result = (await tool.execute({ year: '2023' }, { userId: 'u-1' })) as IncomeSummaryResult

		expect(dep).toHaveBeenCalledWith('u-1', { year: 2023 })
		expect(result.year).toBe(2023)
	})
})

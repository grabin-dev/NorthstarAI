import { describe, expect, it, vi } from 'vitest'
import {
	createListMissingFormsTool,
	type FindByUserDep,
	type MissingFormsResult,
} from '@/lib/contexts/agent/tools/list-missing-forms'

function makeDep(events: Array<{ schemaKey: string }>): FindByUserDep {
	return vi.fn().mockResolvedValue(events)
}

describe('createListMissingFormsTool', () => {
	it('returns a valid ToolDefinition', () => {
		const tool = createListMissingFormsTool({ findByUser: makeDep([]) })
		expect(tool.name).toBe('list_missing_forms')
		expect(tool.description).toBeTruthy()
		expect(tool.schema).toBeDefined()
		expect(tool.execute).toBeInstanceOf(Function)
	})

	it('identifies all forms as missing when no events exist', async () => {
		const dep = makeDep([])
		const tool = createListMissingFormsTool({ findByUser: dep })

		const result = (await tool.execute(
			{ jurisdiction: 'IL', taxYear: 2024 },
			{ userId: 'u-1' },
		)) as MissingFormsResult

		expect(dep).toHaveBeenCalledWith('u-1', { year: 2024, jurisdiction: 'IL' })
		expect(result.found).toEqual([])
		expect(result.missing).toEqual(['form_106', 'schwab_holdings', 'trustee_statement'])
		expect(result.taxYear).toBe(2024)
		expect(result.jurisdiction).toBe('IL')
	})

	it('identifies found and missing forms correctly', async () => {
		const dep = makeDep([
			{ schemaKey: 'form_106' },
			{ schemaKey: 'form_106' },
			{ schemaKey: 'trustee_statement' },
		])
		const tool = createListMissingFormsTool({ findByUser: dep })

		const result = (await tool.execute(
			{ jurisdiction: 'IL', taxYear: 2024 },
			{ userId: 'u-1' },
		)) as MissingFormsResult

		expect(result.found).toEqual(['form_106', 'trustee_statement'])
		expect(result.missing).toEqual(['schwab_holdings'])
	})

	it('reports all found when all expected forms exist', async () => {
		const dep = makeDep([
			{ schemaKey: 'form_106' },
			{ schemaKey: 'schwab_holdings' },
			{ schemaKey: 'trustee_statement' },
		])
		const tool = createListMissingFormsTool({ findByUser: dep })

		const result = (await tool.execute(
			{ jurisdiction: 'IL', taxYear: 2024 },
			{ userId: 'u-1' },
		)) as MissingFormsResult

		expect(result.found).toEqual(['form_106', 'schwab_holdings', 'trustee_statement'])
		expect(result.missing).toEqual([])
	})

	it('defaults jurisdiction to IL and taxYear to previous year', async () => {
		const dep = makeDep([])
		const tool = createListMissingFormsTool({ findByUser: dep })

		const result = (await tool.execute({}, { userId: 'u-1' })) as MissingFormsResult

		const expectedYear = new Date().getFullYear() - 1
		expect(dep).toHaveBeenCalledWith('u-1', { year: expectedYear, jurisdiction: 'IL' })
		expect(result.taxYear).toBe(expectedYear)
		expect(result.jurisdiction).toBe('IL')
	})

	it('returns empty expected list for unknown jurisdiction', async () => {
		const dep = makeDep([{ schemaKey: 'some_form' }])
		const tool = createListMissingFormsTool({ findByUser: dep })

		const result = (await tool.execute(
			{ jurisdiction: 'XX', taxYear: 2024 },
			{ userId: 'u-1' },
		)) as MissingFormsResult

		expect(result.found).toEqual([])
		expect(result.missing).toEqual([])
		expect(result.jurisdiction).toBe('XX')
	})

	it('accepts a custom getExpectedForms dependency', async () => {
		const dep = makeDep([{ schemaKey: 'w2' }])
		const getExpected = vi.fn().mockReturnValue(['w2', '1099'])
		const tool = createListMissingFormsTool({
			findByUser: dep,
			getExpectedForms: getExpected,
		})

		const result = (await tool.execute(
			{ jurisdiction: 'US', taxYear: 2024 },
			{ userId: 'u-1' },
		)) as MissingFormsResult

		expect(getExpected).toHaveBeenCalledWith('US')
		expect(result.found).toEqual(['w2'])
		expect(result.missing).toEqual(['1099'])
	})

	it('coerces string taxYear to number', async () => {
		const dep = makeDep([])
		const tool = createListMissingFormsTool({ findByUser: dep })

		const result = (await tool.execute(
			{ taxYear: '2023', jurisdiction: 'IL' },
			{ userId: 'u-1' },
		)) as MissingFormsResult

		expect(result.taxYear).toBe(2023)
	})

	it('accepts Hebrew "ישראל" as jurisdiction alias', async () => {
		const dep = makeDep([{ schemaKey: 'form_106' }])
		const tool = createListMissingFormsTool({ findByUser: dep })

		const result = (await tool.execute(
			{ jurisdiction: 'ישראל', taxYear: 2025 },
			{ userId: 'u-1' },
		)) as MissingFormsResult

		expect(dep).toHaveBeenCalledWith('u-1', { year: 2025, jurisdiction: 'IL' })
		expect(result.jurisdiction).toBe('IL')
		expect(result.found).toEqual(['form_106'])
		expect(result.missing).toEqual(['schwab_holdings', 'trustee_statement'])
	})

	it('accepts "Israel" / "israel" as jurisdiction alias', async () => {
		const dep = makeDep([])
		const tool = createListMissingFormsTool({ findByUser: dep })

		const result = (await tool.execute(
			{ jurisdiction: 'Israel', taxYear: 2025 },
			{ userId: 'u-1' },
		)) as MissingFormsResult

		expect(result.jurisdiction).toBe('IL')
		expect(result.missing).toEqual(['form_106', 'schwab_holdings', 'trustee_statement'])
	})
})

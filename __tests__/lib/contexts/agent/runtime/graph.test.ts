import { describe, expect, it, vi } from 'vitest'
import {
	type AgentStateType,
	createInitialState,
	mergeMessages,
} from '@/lib/contexts/agent/runtime/state'
import { createCiteDocumentTool } from '@/lib/contexts/agent/tools/cite-document'
import { createQueryEventsTool } from '@/lib/contexts/agent/tools/query-events'

describe('Agent runtime', () => {
	it('AgentState type is defined and createInitialState returns correct shape', () => {
		const state: AgentStateType = createInitialState({
			userId: 'u-1',
			conversationId: 'c-1',
			channel: 'web',
		})

		expect(state).toEqual({
			messages: [],
			userId: 'u-1',
			conversationId: 'c-1',
			channel: 'web',
		})

		const merged = mergeMessages(state.messages, [{ role: 'user', content: 'hello' }])
		expect(merged).toHaveLength(1)
		expect(merged[0]).toEqual({ role: 'user', content: 'hello' })
	})

	it('cite_document tool returns correct structure with deepLink', async () => {
		const tool = createCiteDocumentTool()
		expect(tool.name).toBe('cite_document')

		const result = (await tool.execute(
			{ documentId: 'doc-abc', field: 'grossSalary' },
			{ userId: 'u-1' },
		)) as { documentId: string; field: string; deepLink: string }

		expect(result.documentId).toBe('doc-abc')
		expect(result.field).toBe('grossSalary')
		expect(result.deepLink).toBe('/documents/doc-abc#field=grossSalary')

		// Without field
		const resultNoField = (await tool.execute({ documentId: 'doc-xyz' }, { userId: 'u-1' })) as {
			documentId: string
			field: undefined
			deepLink: string
		}

		expect(resultNoField.deepLink).toBe('/documents/doc-xyz')
		expect(resultNoField.field).toBeUndefined()
	})

	it('query_events tool returns formatted events with bigints as strings', async () => {
		const mockEvents = [
			{
				id: 'ev-1',
				category: 'income',
				kind: 'salary',
				amountMinor: 500000_00n,
				currency: 'ILS',
				eventDate: '2025-12-31',
				counterparty: 'NVIDIA',
				jurisdiction: 'IL',
			},
			{
				id: 'ev-2',
				category: 'income',
				kind: 'bonus',
				amountMinor: 50000_00n,
				currency: 'ILS',
				eventDate: '2025-12-31',
				counterparty: 'NVIDIA',
				jurisdiction: 'IL',
			},
		]

		const queryFinancialEvents = vi.fn().mockResolvedValue(mockEvents)
		const tool = createQueryEventsTool({ queryFinancialEvents })
		expect(tool.name).toBe('query_events')

		const result = (await tool.execute({ kind: 'salary', year: 2025 }, { userId: 'u-1' })) as Array<
			Record<string, unknown>
		>

		expect(queryFinancialEvents).toHaveBeenCalledWith('u-1', {
			category: undefined,
			kind: 'salary',
			year: 2025,
			jurisdiction: undefined,
		})
		expect(result).toHaveLength(2)

		// bigints must be serialised as strings
		const first = result[0]
		const second = result[1]
		expect(first?.amountMinor).toBe('50000000')
		expect(typeof first?.amountMinor).toBe('string')
		expect(second?.amountMinor).toBe('5000000')
		expect(typeof second?.amountMinor).toBe('string')
	})
})

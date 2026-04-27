import { describe, expect, it, vi, beforeEach } from 'vitest'
import {
	createSearchKnowledgeTool,
	searchKnowledge,
} from '@/lib/contexts/agent/tools/search-knowledge'

const fetchMock = vi.fn()
vi.stubGlobal('fetch', fetchMock)

beforeEach(() => {
	fetchMock.mockReset()
})

function jsonResponse(body: unknown): Response {
	return new Response(JSON.stringify(body), {
		status: 200,
		headers: { 'Content-Type': 'application/json' },
	})
}

function errorResponse(status = 500): Response {
	return new Response('error', { status })
}

const SEARCH_RESPONSE = {
	query: {
		search: [
			{ title: 'מס הכנסה', snippet: 'מס על הכנסות' },
			{ title: 'זיכוי ממס', snippet: 'זיכויים שונים' },
			{ title: 'ניכויים', snippet: 'ניכויים מותרים' },
		],
	},
}

function extractResponse(title: string, extract: string) {
	return {
		query: {
			pages: {
				'1': { title, extract },
			},
		},
	}
}

describe('searchKnowledge', () => {
	it('returns structured results from search + extract APIs', async () => {
		// First call: search API
		fetchMock.mockResolvedValueOnce(jsonResponse(SEARCH_RESPONSE))
		// Next 3 calls: extract API for each result
		fetchMock.mockResolvedValueOnce(
			jsonResponse(extractResponse('מס הכנסה', 'מס הכנסה הוא מס ישיר המוטל על הכנסותיהם של יחידים.')),
		)
		fetchMock.mockResolvedValueOnce(
			jsonResponse(extractResponse('זיכוי ממס', 'זיכוי ממס מפחית את סכום המס.')),
		)
		fetchMock.mockResolvedValueOnce(
			jsonResponse(extractResponse('ניכויים', 'ניכויים מותרים בחישוב ההכנסה החייבת.')),
		)

		const results = await searchKnowledge('מס הכנסה', 'he')

		expect(results).toHaveLength(3)
		expect(results[0]).toEqual({
			title: 'מס הכנסה',
			excerpt: 'מס הכנסה הוא מס ישיר המוטל על הכנסותיהם של יחידים.',
			url: 'https://www.kolzchut.org.il/he/%D7%9E%D7%A1_%D7%94%D7%9B%D7%A0%D7%A1%D7%94',
		})
		expect(results[1]!.title).toBe('זיכוי ממס')
		expect(results[2]!.title).toBe('ניכויים')
	})

	it('returns empty array when search yields no results', async () => {
		fetchMock.mockResolvedValueOnce(jsonResponse({ query: { search: [] } }))

		const results = await searchKnowledge('nonexistent topic', 'he')
		expect(results).toEqual([])
		// Should not attempt extract calls when there are no search results
		expect(fetchMock).toHaveBeenCalledTimes(1)
	})

	it('uses English API base when locale is en', async () => {
		fetchMock.mockResolvedValueOnce(
			jsonResponse({
				query: {
					search: [{ title: 'Income Tax', snippet: 'tax on income' }],
				},
			}),
		)
		fetchMock.mockResolvedValueOnce(
			jsonResponse(extractResponse('Income Tax', 'Income tax is levied on earnings.')),
		)

		const results = await searchKnowledge('income tax', 'en')

		expect(results).toHaveLength(1)
		expect(results[0]!.url).toContain('/en/')
		expect(fetchMock.mock.calls[0]![0]).toContain('/en/api.php')
	})

	it('falls back to snippet when extract is empty', async () => {
		fetchMock.mockResolvedValueOnce(
			jsonResponse({
				query: {
					search: [{ title: 'ביטוח לאומי', snippet: 'ביטוח סוציאלי' }],
				},
			}),
		)
		fetchMock.mockResolvedValueOnce(jsonResponse({ query: { pages: { '1': { title: 'ביטוח לאומי' } } } }))

		const results = await searchKnowledge('ביטוח לאומי', 'he')

		expect(results).toHaveLength(1)
		expect(results[0]!.excerpt).toBe('ביטוח סוציאלי')
	})

	it('returns empty array when search API fails', async () => {
		fetchMock.mockResolvedValueOnce(errorResponse())

		const results = await searchKnowledge('מס הכנסה', 'he')
		expect(results).toEqual([])
	})
})

describe('createSearchKnowledgeTool', () => {
	it('returns a valid ToolDefinition', () => {
		const tool = createSearchKnowledgeTool()
		expect(tool.name).toBe('search_knowledge')
		expect(tool.description).toContain('Kol Zchut')
		expect(tool.schema).toBeDefined()
		expect(tool.execute).toBeInstanceOf(Function)
	})

	it('execute returns results on success', async () => {
		fetchMock.mockResolvedValueOnce(
			jsonResponse({
				query: {
					search: [{ title: 'פנסיה', snippet: 'חיסכון פנסיוני' }],
				},
			}),
		)
		fetchMock.mockResolvedValueOnce(
			jsonResponse(extractResponse('פנסיה', 'פנסיה היא תשלום חודשי לגמלאים.')),
		)

		const tool = createSearchKnowledgeTool()
		const result = (await tool.execute({ query: 'פנסיה' }, { userId: 'u-1' })) as {
			results: unknown[]
		}

		expect(result.results).toHaveLength(1)
	})

	it('execute returns graceful message on error', async () => {
		fetchMock.mockRejectedValueOnce(new Error('network failure'))

		const tool = createSearchKnowledgeTool()
		const result = (await tool.execute({ query: 'test' }, { userId: 'u-1' })) as {
			results: unknown[]
			message: string
		}

		expect(result.results).toEqual([])
		expect(result.message).toContain('Failed to search')
	})

	it('execute returns no-results message when search is empty', async () => {
		fetchMock.mockResolvedValueOnce(jsonResponse({ query: { search: [] } }))

		const tool = createSearchKnowledgeTool()
		const result = (await tool.execute({ query: 'xyz' }, { userId: 'u-1' })) as {
			results: unknown[]
			message: string
		}

		expect(result.results).toEqual([])
		expect(result.message).toContain('No results found')
	})

	it('defaults locale to he when not provided', async () => {
		fetchMock.mockResolvedValueOnce(jsonResponse({ query: { search: [] } }))

		const tool = createSearchKnowledgeTool()
		await tool.execute({ query: 'test' }, { userId: 'u-1' })

		expect(fetchMock.mock.calls[0]![0]).toContain('/he/api.php')
	})
}
)

import { z } from 'zod'
import type { ToolDefinition } from './types'

const SearchKnowledgeSchema = z.object({
	query: z.string(),
	locale: z.enum(['he', 'en']).default('he'),
})

export type KnowledgeResult = {
	title: string
	excerpt: string
	url: string
}

const MAX_RESULTS = 3

function buildApiBase(locale: string): string {
	if (locale === 'en') {
		return 'https://www.kolzchut.org.il/en/api.php'
	}
	return 'https://www.kolzchut.org.il/he/api.php'
}

function buildArticleUrl(title: string, locale: string): string {
	const encoded = encodeURIComponent(title.replace(/ /g, '_'))
	if (locale === 'en') {
		return `https://www.kolzchut.org.il/en/${encoded}`
	}
	return `https://www.kolzchut.org.il/he/${encoded}`
}

type SearchApiResponse = {
	query?: {
		search?: Array<{
			title: string
			snippet?: string
		}>
	}
}

type ExtractApiResponse = {
	query?: {
		pages?: Record<
			string,
			{
				title: string
				extract?: string
			}
		>
	}
}

async function searchArticles(
	query: string,
	locale: string,
): Promise<Array<{ title: string; snippet: string }>> {
	const base = buildApiBase(locale)
	const params = new URLSearchParams({
		action: 'query',
		list: 'search',
		srsearch: query,
		srlimit: String(MAX_RESULTS),
		format: 'json',
		origin: '*',
	})

	const res = await fetch(`${base}?${params.toString()}`)
	if (!res.ok) {
		return []
	}

	const data: SearchApiResponse = await res.json()
	const hits = data.query?.search ?? []

	return hits.map((h) => ({
		title: h.title,
		snippet: h.snippet ?? '',
	}))
}

async function fetchExcerpt(title: string, locale: string): Promise<string> {
	const base = buildApiBase(locale)
	const params = new URLSearchParams({
		action: 'query',
		prop: 'extracts',
		titles: title,
		format: 'json',
		explaintext: '1',
		exintro: '1',
		origin: '*',
	})

	const res = await fetch(`${base}?${params.toString()}`)
	if (!res.ok) {
		return ''
	}

	const data: ExtractApiResponse = await res.json()
	const pages = data.query?.pages ?? {}
	const page = Object.values(pages)[0]
	return page?.extract ?? ''
}

export async function searchKnowledge(
	query: string,
	locale: string,
): Promise<KnowledgeResult[]> {
	const hits = await searchArticles(query, locale)
	if (hits.length === 0) {
		return []
	}

	const results = await Promise.all(
		hits.map(async (hit) => {
			const excerpt = await fetchExcerpt(hit.title, locale)
			return {
				title: hit.title,
				excerpt: excerpt || hit.snippet,
				url: buildArticleUrl(hit.title, locale),
			}
		}),
	)

	return results
}

export function createSearchKnowledgeTool(): ToolDefinition {
	return {
		name: 'search_knowledge',
		description:
			'Search the Kol Zchut (כל זכות) knowledge base for information about Israeli tax law, ' +
			'rights, entitlements, benefits, and regulations. Use this tool when the user asks about ' +
			'Israeli legal rights, tax rules, social benefits, labor law, pensions, or government regulations.',
		schema: SearchKnowledgeSchema,
		async execute(args: unknown, _context: { userId: string }) {
			const parsed = SearchKnowledgeSchema.parse(args)
			try {
				const results = await searchKnowledge(parsed.query, parsed.locale)
				if (results.length === 0) {
					return { results: [], message: 'No results found on Kol Zchut for this query.' }
				}
				return { results }
			} catch {
				return { results: [], message: 'Failed to search Kol Zchut. Please try again later.' }
			}
		},
	}
}
